// Ocupa el lugar de "@hcaptcha/react-hcaptcha": en la demo no hay nada que proteger de robots.
import { forwardRef, useEffect, useImperativeHandle } from "react";

export default forwardRef(function Captcha({ onVerify }, ref) {
  useImperativeHandle(ref, () => ({ resetCaptcha: () => onVerify("demo") }));
  useEffect(() => onVerify("demo"), []); // una sola vez, al aparecer
  return <p>La comprobación de que no sos un robot se saltea en la demo.</p>;
});
