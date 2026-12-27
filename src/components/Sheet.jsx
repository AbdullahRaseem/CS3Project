import { useEffect, useRef } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";

// A bottom sheet on phones and a centered dialog on larger screens.
export default function Sheet({ title, onClose, children, footer, className = "" }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className={"planner exercise-picker-dialog " + className} aria-label={title}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <header className="gymfit-dialog-header">
      <h2>{title}</h2>
      <button type="button" className="secondary icon-button" aria-label="Close" onClick={onClose}><CloseRounded aria-hidden="true" /></button>
    </header>
    <div className="gymfit-dialog-body">{children}</div>
    {footer && <footer className="gymfit-dialog-footer">{footer}</footer>}
  </dialog>;
}
