"""Turn RobotEra's XHAND1 MH2.25 MIT archive into two web-ready hand models.

Input: xhand.zip from https://github.com/roboterax/xhand1/blob/bbe9d1a9c5d291b6f37230707119ab635d08e7d4/downloads/XHAND1_URDF_MH2.25_20261118_MIT.zip
Output: gzip JSON. Each positions array contains interleaved XYZ, delta-coded
per component (stride 3), signed 16-bit LE in 10 micron units. Each indices
array contains triangle indices delta-coded modulo 65536 (stride 1), 16-bit LE.
"""
import argparse
import base64
import gzip
import json
import math
import posixpath
import struct
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / "src" / "assets" / "xhand"
UNIT = 100000
CREASE = math.cos(math.radians(38))


def vec(text):
    return list(map(float, text.split()))


def read_visual(raw):
    count, = struct.unpack_from('<I', raw, 80)
    assert len(raw) == 84 + 50 * count
    triangles = []
    signature = []
    for t in struct.iter_unpack('<12fH', raw[84:]):
        a, b, c = (tuple(round(v * UNIT) for v in t[k:k + 3]) for k in (3, 6, 9))
        # Include winding when recognizing coincident parts on other fingers.
        signature.append(min((a, b, c), (b, c, a), (c, a, b)))
        normal = t[:3]
        assert abs(math.hypot(*normal) - 1) < .0001
        triangles.append((a, b, c, normal))
    return triangles, tuple(sorted(signature))


def translated_sensor(raw, reference):
    """All four finger sensor shells differ by a constant local Z offset.
    Verify the entire unquantized vertex stream before sharing one mesh."""
    def vertices(data):
        for t in struct.iter_unpack('<12fH', data[84:]):
            yield from (t[3:6], t[6:9], t[9:12])
    assert len(raw) == len(reference)
    offsets = []
    for (x, y, z), (a, b, c) in zip(vertices(raw), vertices(reference)):
        assert abs(x - a) < 1e-8 and abs(y - b) < 1e-8
        offsets.append(z - c)
    assert max(offsets) - min(offsets) < 1e-8
    return math.fsum(offsets) / len(offsets)


def pack(values, stride):
    assert min(values) >= (-32768 if stride == 3 else 0)
    assert max(values) < (32768 if stride == 3 else 65536)
    delta = [v - (values[k - stride] if k >= stride else 0)
             for k, v in enumerate(values)]
    data = struct.pack('<%dH' % len(values), *(v & 65535 for v in delta))
    return base64.b64encode(data).decode('ascii')


def strips(faces):
    """Order triangles by shared edges. The first two indices of each
    successive triangle usually repeat the previous two in reverse order,
    giving short, repetitive deltas. Cyclic shifts preserve winding."""
    edges = {}
    for n, face in enumerate(faces):
        for i in range(3):
            edges[face[i], face[(i+1) % 3]] = (n, i)
    seen = set()
    for n in range(len(faces)):
        if n in seen:
            continue
        stack = [(n, 0)]
        while stack:
            k, start = stack.pop()
            if k in seen:
                continue
            seen.add(k)
            face = faces[k][start:] + faces[k][:start]
            yield face
            for i in range(3):
                neighbor = edges.get((face[(i+1) % 3], face[i]))
                if neighbor and neighbor[0] not in seen:
                    stack.append(neighbor)


def geometry(triangles):
    # Adjacent triangle corners can share a vertex precisely when connected
    # through a sequence of smooth edges. Separate disconnected surfaces even
    # when two mounting components happen to meet at a single point.
    roots = list(range(3 * len(triangles)))
    def root(a):
        while roots[a] != a:
            roots[a] = roots[roots[a]]
            a = roots[a]
        return a
    def union(a, b):
        roots[root(b)] = root(a)
    edges = {}
    valid = []
    for k, tri in enumerate(triangles):
        a, b, c, normal = tri
        u, v = [x - y for x, y in zip(b, a)], [x - y for x, y in zip(c, a)]
        cross = (u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0])
        if not any(cross):
            continue  # Sub-grid slivers have no area after quantization.
        valid.append(k)
        for s, t in ((0, 1), (1, 2), (2, 0)):
            i, j = 3*k + s, 3*k + t
            prev = edges.pop((tri[t], tri[s]), None)
            if prev is None:
                edges[tri[s], tri[t]] = (i, j)
                continue
            m, n = prev
            other = triangles[m // 3][3]
            if sum(x * y for x, y in zip(normal, other)) >= CREASE:
                union(i, n)
                union(j, m)
    verts = {}
    positions, indices = [], []
    faces = [tuple(root(3*k + t) for t in range(3)) for k in valid]
    for face in strips(faces):
        for idx in face:
            if idx not in verts:
                verts[idx] = len(verts)
                positions.extend(triangles[idx // 3][idx % 3])
            indices.append(verts[idx])
    assert len(indices) == len(valid) * 3
    return {'positions': pack(positions, 3), 'indices': pack(indices, 1)}


def convert(archive, side):
    prefix = 'xhand_' + side
    uri = prefix + '/urdf/' + prefix + '.urdf'
    robot = ET.fromstring(archive.read(uri))
    assert archive.read('LICENSE') == archive.read(prefix + '/LICENSE')
    joints = {j.find('child').get('link'): j for j in robot.findall('joint')}
    parents = {j.find('parent').get('link') for j in joints.values()}
    links, meshes, seen = [], [], {}
    reference = None
    for link in robot.findall('link'):
        name = link.get('name')
        if name.endswith(('_ee_link', '_tip')):
            assert name not in parents and joints[name].get('type') == 'fixed'
            continue
        assert len(link.findall('visual')) == 1
        vis = link.find('visual')
        for field in ('xyz', 'rpy'):
            assert vec(vis.find('origin').get(field)) == [0, 0, 0]
        mesh = vis.find('geometry/mesh')
        assert vec(mesh.get('scale', '1 1 1')) == [1, 1, 1]
        path = mesh.get('filename')
        if path.startswith('package://'):
            path = path[len('package://'):]
        else:
            path = posixpath.normpath(posixpath.join(posixpath.dirname(uri), path))
        assert path.startswith(prefix + '/meshes/')
        assert b'SPDX-License-Identifier: MIT' in archive.read(path + '.license')
        raw = archive.read(path)
        dz = 0
        if name.endswith('_sensor_link') and '_thumb_' not in name:
            if reference is None:
                reference = raw
            else:
                dz = translated_sensor(raw, reference)
                raw = reference
        faces, key = read_visual(raw)
        if key not in seen:
            seen[key] = len(meshes)
            meshes.append(geometry(faces))
        j = joints.get(name)
        info = dict(name=name, parent=None, xyz=[0, 0, 0], rpy=[0, 0, 0], axis=None,
                    lower=None, upper=None, joint=None, mesh=seen[key],
                    color=vec(vis.find('material/color').get('rgba')))
        if j is not None:
            info.update(parent=j.find('parent').get('link'),
                        xyz=vec(j.find('origin').get('xyz')),
                        rpy=vec(j.find('origin').get('rpy')))
            assert info['parent'] in {l['name'] for l in links}
            if dz:
                # Bake the mesh shift only into fixed leaf placement. No
                # descendant or movable joint can move relative to the URDF.
                assert name not in parents and j.get('type') == 'fixed'
                assert info['rpy'] == [0, 0, 0]
                info['xyz'][2] += dz
            if j.get('type') != 'fixed':
                assert j.get('type') == 'revolute'
                info.update(joint=j.get('name'), axis=vec(j.find('axis').get('xyz')),
                            lower=float(j.find('limit').get('lower')),
                            upper=float(j.find('limit').get('upper')))
        links.append(info)
    assert len(links) == 29 and sum(l['joint'] is not None for l in links) == 12
    model = dict(license=archive.read('LICENSE').decode(), side=side, links=links, meshes=meshes)
    raw = json.dumps(model, separators=(',', ':'), allow_nan=False).encode('utf8')
    blob = gzip.compress(raw, compresslevel=9, mtime=0)
    assert json.loads(gzip.decompress(blob)) == model
    print(side, len(meshes), 'meshes,', len(blob), 'bytes,', len(base64.b64encode(blob)), 'base64 chars')
    (OUTPUT / (side + '.bin')).write_bytes(blob)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    with ZipFile(parser.parse_args().archive) as archive:
        assert archive.testzip() is None
        for which in ('right', 'left'):
            convert(archive, which)
