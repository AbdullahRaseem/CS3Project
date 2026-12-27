import { useEffect, useRef, useState } from "react";

const problems = {
  NotAllowedError: "Camera access is off. Allow it in your phone or browser settings, then try again.",
  NotFoundError: "No camera was found on this device.",
  NotReadableError: "Another app is using the camera. Close it and try again.",
};

// Streams the camera into a video element and turns it off when the view closes. Video never leaves the device.
export default function useCamera(facing) {
  const video = useRef(null);
  const [state, setState] = useState({ status: "starting", message: "" });

  useEffect(() => {
    let stream;
    let closed = false;
    const element = video.current;

    async function open() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
        const next = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (closed) {
          next.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = next;
        element.srcObject = stream;
        await element.play();
        if (!closed) setState({ status: "ready", message: "" });
      } catch (error) {
        if (!closed) setState({ status: "error", message: problems[error.name] ?? "The camera couldn’t start. Close this and try again." });
      }
    }

    // Phones pause the video when the app goes to the background.
    const resume = () => { if (stream && !document.hidden) element.play().catch(() => {}); };
    document.addEventListener("visibilitychange", resume);
    open();
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", resume);
      stream?.getTracks().forEach((track) => track.stop());
      element.srcObject = null;
    };
  }, [facing]);

  return { video, ...state };
}
