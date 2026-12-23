"use client";

import * as React from "react";
import { Eye, EyeOff, AlertTriangle } from "lucide-react";

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  minLength?: number;
}

export function PasswordField({
  id,
  name,
  label,
  autoComplete = "current-password",
  placeholder = "Enter password",
  disabled = false,
  required = true,
  minLength,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);
  const [capsLockOn, setCapsLockOn] = React.useState(false);

  const syncCapsLock = (e: React.KeyboardEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>) => {
    if ("getModifierState" in e && typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-[#D1D1D6] leading-tight"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          defaultValue=""
          disabled={disabled}
          placeholder={placeholder}
          onKeyDown={syncCapsLock}
          onKeyUp={syncCapsLock}
          onFocus={syncCapsLock}
          onBlur={() => setCapsLockOn(false)}
          className="auth-input auth-password-input pl-3.5 pr-11"
        />

        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          title={visible ? "Hide password" : "Show password"}
          disabled={disabled}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-[6px] inline-flex items-center justify-center text-[#A1A1AA] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7F3F] transition-colors disabled:opacity-50"
        >
          {visible ? (
            <EyeOff className="h-4 w-4 pointer-events-none" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4 pointer-events-none" aria-hidden="true" />
          )}
        </button>
      </div>

      {capsLockOn && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-[12px] font-medium text-amber-300 pt-0.5"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Caps Lock is on</span>
        </p>
      )}
    </div>
  );
}
