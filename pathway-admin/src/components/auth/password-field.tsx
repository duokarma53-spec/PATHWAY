"use client";

import * as React from "react";
import { Eye, EyeOff, Lock, AlertTriangle } from "lucide-react";

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  srOnlyLabel?: boolean;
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
  srOnlyLabel = false,
  autoComplete = "current-password",
  placeholder = "Enter your password",
  disabled = false,
  required = true,
  minLength,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);
  const [capsLockOn, setCapsLockOn] = React.useState(false);

  const syncCapsLock = (
    e: React.KeyboardEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>
  ) => {
    if ("getModifierState" in e && typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={
          srOnlyLabel
            ? "sr-only"
            : "block text-[13px] font-medium text-[#E4E4E7] leading-tight pl-2"
        }
      >
        {label}
      </label>

      <div className="relative">
        <Lock
          className="absolute left-4 top-1/2 -translate-y-1/2 h-[17px] w-[17px] text-white/75 pointer-events-none"
          aria-hidden="true"
        />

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
          className="auth-input auth-password-input pl-11 pr-12"
        />

        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          title={visible ? "Hide password" : "Show password"}
          disabled={disabled}
          className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86D2AE] transition-colors disabled:opacity-50"
        >
          {visible ? (
            <Eye className="h-[17px] w-[17px] pointer-events-none" aria-hidden="true" />
          ) : (
            <EyeOff className="h-[17px] w-[17px] pointer-events-none" aria-hidden="true" />
          )}
        </button>
      </div>

      {capsLockOn && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-[12px] font-medium text-amber-300 pt-0.5 pl-3"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Caps Lock is on</span>
        </p>
      )}
    </div>
  );
}
