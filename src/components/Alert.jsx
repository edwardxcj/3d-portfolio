import PropTypes from "prop-types";

const status = {
  danger: "Failed",
  success: "Success",
  preview: "Preview only.",
};

function Alert({ type, text }) {
  return (
    <div className="signal-feedback" role="alert" data-type={type}>
      <strong>{status[type]}</strong> {text}
    </div>
  );
}

Alert.propTypes = { type: PropTypes.string, text: PropTypes.string.isRequired };
export default Alert;
