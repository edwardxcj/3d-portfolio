"""Convert UFACTORY's xarm_ros DAE visuals and joint frames to a compact web asset.

Run with the xarm_ros checkout (64ee0e91d4f2cc38b69c6650f0328d7fc7e494af).
The archive includes the vendor's license. No ROS installation is needed.
"""
import argparse
import gzip
import json
import math
from pathlib import Path
import re
import xml.etree.ElementTree as ET

from convert_xhand import UNIT, geometry

OUT = Path(__file__).resolve().parents[1] / "src/assets/xarm"
REVISION = "64ee0e91d4f2cc38b69c6650f0328d7fc7e494af"


def transform(m, v):
    return tuple(sum(m[i+j]*x for j, x in enumerate(v)) for i in range(0, 16, 4))


def visuals(path):
    """Bake the authored transforms into link-local coordinates, in metres."""
    xml = ET.parse(path).getroot()
    for e in xml.iter():
        e.tag = e.tag.split('}')[-1]
    assert xml.findtext('asset/up_axis') == 'Z_UP'
    assert xml.find('asset/unit').get('meter') == '1'
    meshes = {'#'+e.get('id'): e.find('mesh') for e in xml.iter('geometry')}
    parents = {child: e for e in xml.iter() for child in e}
    for item in xml.iter('instance_geometry'):
        mesh = meshes[item.get('url')]
        matrices = []
        node = parents[item]
        while node.tag == 'node':
            for child in node:
                assert child.tag not in ['rotate', 'scale', 'translate']
            for matrix in node.findall('matrix'):
                matrices.append(list(map(float, matrix.text.split())))
            node = parents[node]

        def vertex(v):
            for m in matrices:
                v = transform(m, v)
            return tuple(round(x*UNIT) for x in v[:3])

        points = {}
        for source in mesh.findall('source'):
            vals = list(map(float, source.findtext('float_array').split()))
            if source.find('technique_common/accessor').get('stride') == '3':
                points['#'+source.get('id')] = list(zip(*[iter(vals)]*3))
        position = mesh.find('vertices/input[@semantic="POSITION"]').get('source')
        vertices = [vertex((*v, 1)) for v in points[position]]
        for group in mesh.findall('triangles'):
            inputs = {e.get('semantic'): int(e.get('offset')) for e in group.findall('input')}
            stride = max(inputs.values())+1
            stream = list(map(int, group.findtext('p').split()))
            indices = stream[inputs['VERTEX']::stride]
            assert len(indices) == 3 * int(group.get('count'))
            triangles = []
            for i, j, k in zip(*[iter(indices)]*3):
                a, b, c = vertices[i], vertices[j], vertices[k]
                u, v = [x-y for x, y in zip(b, a)], [x-y for x, y in zip(c, a)]
                n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]
                length = math.hypot(*n)
                if length:
                    triangles.append((a, b, c, [x/length for x in n]))
            finish = 'shell' if '白' in group.get('material', '') else 'metal'
            yield {'surface': finish, **geometry(triangles)}


def convert(root, n):
    base = root / 'xarm_description'
    name = 'xarm'+str(n)
    macro = (base / f'urdf/{name}/{name}.urdf.xacro').read_text()
    params = (base/f'config/kinematics/default/{name}_default_kinematics.yaml').read_text()
    blocks = re.split(r'joint\d+:', params)[1:]
    assert len(blocks) == n and macro.count('<axis xyz="0 0 1"') == n

    def limit(i, key):
        value = re.search(fr'joint{i}_{key}_limit:=\$\{{([^}}]+)\}}', macro).group(1)
        if value == 'pi':
            return math.pi
        if value.endswith('*pi'):
            return float(value[:-3])*math.pi
        return float(value)

    links = []
    for i in range(n+1):
        path = base / f'meshes/{name}_1305/visual' / ('link_base.dae' if i == 0 else f'link{i}.dae')
        parts = list(visuals(path))
        assert parts
        link = {'parts': parts}
        if i:
            values = [float(x) for x in re.findall(r':\s*([-+0-9.eE]+)', blocks[i-1])]
            assert len(values) == 6
            link.update(xyz=values[:3], rpy=values[3:], lower=limit(i,'lower'), upper=limit(i,'upper'))
        links.append(link)
    notice = (root/'LICENSE').read_text()
    data = {'source': 'https://github.com/xArm-Developer/xarm_ros/tree/'+REVISION,
            'license': notice, 'model': f'xArm {n}', 'links': links}
    OUT.mkdir(exist_ok=True)
    (OUT/'LICENSE').write_text(notice)
    payload = json.dumps(data, separators=(',', ':')).encode()
    (OUT/f'{name}.bin').write_bytes(gzip.compress(payload, mtime=0))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--dof", default=7, type=int, choices=(5, 6, 7))
    args = parser.parse_args()
    convert(args.root, args.dof)
