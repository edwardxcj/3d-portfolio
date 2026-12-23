import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { homeAngles, jointRanges } from "./homeMotion.js";

const axes = [
  "Base",
  "Shoulder",
  "Upper arm",
  "Elbow",
  "Forearm",
  "Wrist bend",
  "Wrist roll",
];
const arm = [...axes, "grip"];
const digits = ["thumb", "index", "middle", "ring", "little"];
const neutral = {
  angles: homeAngles,
  thumb: 0,
  index: 0,
  middle: 0,
  ring: 0,
  little: 0,
};

export default function ArmControls({ controls, onClose }) {
  const [hand, setHand] = useState(false);
  const [values, setValues] = useState(() => ({
    ...neutral,
    angles: controls.current?.angles() ?? homeAngles,
  }));
  const [limited, setLimited] = useState(null);
  const first = useRef(null);
  const grip = Math.round(
    digits.reduce((sum, key) => sum + values[key], 0) / digits.length,
  );
  useEffect(() => {
    first.current.focus({ preventScroll: true });
    const rig = controls.current;
    if (rig)
      rig.onDrag = (angles) => {
        setLimited(null);
        setValues((prev) => ({ ...prev, angles }));
      };
    return () => {
      if (rig) delete rig.onDrag;
      rig?.highlight(null);
      rig?.setJoints(null);
    };
  }, [controls]);
  useEffect(() => {
    const pose = { angles: values.angles };
    for (const name of digits) pose[name] = values[name] / 50 - 1;
    controls.current?.setJoints(pose);
  }, [controls, values]);

  function changeAngle(index, value) {
    const angles = [...values.angles];
    const accepted =
      controls.current?.limitAngle(angles, index, value) ?? value;
    setLimited(accepted === value ? null : index);
    if (accepted === angles[index]) return;
    angles[index] = accepted;
    setValues({ ...values, angles });
  }

  function changeFinger(name, value) {
    setLimited(null);
    const next = { ...values };
    if (name === "grip") {
      for (const key of digits) next[key] = value;
    } else next[name] = value;
    setValues(next);
  }

  function selectHand(showHand) {
    controls.current?.highlight(null);
    setLimited(null);
    setHand(showHand);
  }
  return (
    <section className="lab-controls" aria-label="Robot controls">
      <div className="lab-selectors">
        <button
          ref={first}
          type="button"
          aria-pressed={!hand}
          onClick={() => selectHand(false)}
        >
          Arm
        </button>
        <button
          type="button"
          aria-pressed={hand}
          onClick={() => selectHand(true)}
        >
          Fingers
        </button>
        <button type="button" className="lab-done" onClick={onClose}>
          Done <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="lab-sliders">
        {(hand ? digits : arm).map((key, index) => {
          const angle = !hand && index < axes.length;
          const value = angle
            ? values.angles[index]
            : key === "grip"
              ? grip
              : values[key];
          const label = key.charAt(0).toUpperCase() + key.slice(1);
          const joint = angle ? "J" + (index + 1) : "";
          const [min, max] = angle ? jointRanges[index] : [0, 100];
          const display = Math.round(value) + (angle ? "°" : "%");
          const rotation = key === "Upper arm" || key === "Forearm";
          const highlight = () =>
            controls.current?.highlight(angle ? index : null);
          const clear = () => controls.current?.highlight(null);
          return (
            <label
              key={key}
              data-limited={limited === index || undefined}
              onPointerEnter={highlight}
              onPointerLeave={clear}
              onFocus={highlight}
              onBlur={clear}
            >
              <span className="lab-control-name">
                {joint && <small>{joint} </small>}
                {label}
              </span>
              <input
                type="range"
                aria-label={
                  angle
                    ? joint + " " + label + (rotation ? " rotation" : "")
                    : label
                }
                aria-valuetext={display}
                min={min}
                max={max}
                style={{ "--value": ((value - min) / (max - min)) * 100 + "%" }}
                value={value}
                onChange={(event) =>
                  angle
                    ? changeAngle(index, event.target.valueAsNumber)
                    : changeFinger(key, event.target.valueAsNumber)
                }
              />
              <span className="lab-readout" aria-hidden="true">
                {display}
              </span>
            </label>
          );
        })}
      </div>
      <div className="lab-controls-footer">
        <button
          className="lab-reset"
          type="button"
          onClick={() => {
            setLimited(null);
            setValues(neutral);
            controls.current?.reset();
          }}
        >
          ↺ Reset pose
        </button>
        <span role="status">
          {limited !== null && "J" + (limited + 1) + " limit reached"}
        </span>
      </div>
    </section>
  );
}
ArmControls.propTypes = {
  controls: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
};
