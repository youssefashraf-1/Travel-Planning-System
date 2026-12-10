"use client";

import { useEffect } from "react";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Feedback = { message: HTMLSpanElement; previousInvalid: string | null; custom: boolean };

const feedback = new WeakMap<Control, Feedback>();
let nextId = 0;

function isControl(target: unknown): target is Control {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
}

function showError(control: Control, text: string, custom = false) {
  let entry = feedback.get(control);
  if (!entry) {
    const message = document.createElement("span");
    message.id = `inline-validation-${++nextId}`;
    message.className = "field-error inline-validation";
    message.setAttribute("role", "alert");
    entry = { message, previousInvalid: control.getAttribute("aria-invalid"), custom };
    feedback.set(control, entry);
    control.insertAdjacentElement("afterend", message);
  }
  entry.custom = custom;
  entry.message.textContent = text;
  const describedBy = new Set((control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean));
  describedBy.add(entry.message.id);
  control.setAttribute("aria-describedby", [...describedBy].join(" "));
  control.setAttribute("aria-invalid", "true");
}

function clearError(control: Control) {
  const entry = feedback.get(control);
  if (!entry) return;
  const describedBy = (control.getAttribute("aria-describedby") ?? "").split(/\s+/)
    .filter((id) => id && id !== entry.message.id);
  if (describedBy.length) control.setAttribute("aria-describedby", describedBy.join(" "));
  else control.removeAttribute("aria-describedby");
  if (entry.previousInvalid === null) control.removeAttribute("aria-invalid");
  else control.setAttribute("aria-invalid", entry.previousInvalid);
  entry.message.remove();
  feedback.delete(control);
}

export function reportFieldError(form: HTMLFormElement, name: string, text: string) {
  const control = form.elements.namedItem(name);
  if (!isControl(control)) return;
  showError(control, text, true);
  control.focus();
}

/** Keep native constraint validation and show its messages inline as well. */
export function FormValidation() {
  useEffect(() => {
    function onInvalid(event: Event) {
      const control = event.target;
      if (isControl(control)) showError(control, control.validationMessage);
    }
    function onEdit(event: Event) {
      const control = event.target;
      if (!isControl(control) || !control.form) return;
      for (const field of control.form.elements) {
        if (isControl(field) && (feedback.get(field)?.custom || field.validity.valid)) clearError(field);
      }
    }
    function onReset(event: Event) {
      if (!(event.target instanceof HTMLFormElement)) return;
      for (const field of event.target.elements) {
        if (isControl(field)) clearError(field);
      }
    }

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("reset", onReset, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("reset", onReset, true);
    };
  }, []);
  return null;
}
