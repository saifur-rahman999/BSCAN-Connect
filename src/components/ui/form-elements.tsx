"use client";

import React, { useId, useRef, useEffect } from "react";

export type FormState = {
  errors?: Record<string, string[]>;
  message?: string;
  status?: "success" | "error" | "idle";
  values?: Record<string, string>;
};

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
  error?: string[];
};

export const FormInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, description, error, className, id: externalId, required, ...props }, ref) => {
    const internalId = useId();
    const id = externalId || internalId;
    const descriptionId = `${id}-desc`;
    const errorId = `${id}-error`;
    const hasError = !!error?.length;

    const describedBy = [
      description ? descriptionId : null,
      hasError ? errorId : null,
    ].filter(Boolean).join(" ") || undefined;

    return (
      <div className={`space-y-1 ${className || ""}`}>
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label} {required && <span aria-hidden="true" className="text-error">*</span>}
        </label>
        {description && (
          <p id={descriptionId} className="text-sm text-muted">
            {description}
          </p>
        )}
        <input
          id={id}
          ref={ref}
          required={required}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby={describedBy}
          className={`block w-full rounded-md border p-2 focus:ring-2 focus:ring-primary ${
            hasError ? "border-error focus:ring-error" : "border-border"
          }`}
          {...props}
        />
        {hasError && (
          <p id={errorId} className="text-sm font-medium text-error">
            {error[0]}
          </p>
        )}
      </div>
    );
  }
);
FormInput.displayName = "FormInput";

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  description?: string;
  error?: string[];
  options: { value: string; label: string }[];
  placeholder?: string;
};

export const FormSelect = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, description, error, options, placeholder, className, id: externalId, required, ...props }, ref) => {
    const internalId = useId();
    const id = externalId || internalId;
    const descriptionId = `${id}-desc`;
    const errorId = `${id}-error`;
    const hasError = !!error?.length;

    const describedBy = [
      description ? descriptionId : null,
      hasError ? errorId : null,
    ].filter(Boolean).join(" ") || undefined;

    return (
      <div className={`space-y-1 ${className || ""}`}>
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label} {required && <span aria-hidden="true" className="text-error">*</span>}
        </label>
        {description && (
          <p id={descriptionId} className="text-sm text-muted">
            {description}
          </p>
        )}
        <select
          id={id}
          ref={ref}
          required={required}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby={describedBy}
          className={`block w-full rounded-md border p-2 focus:ring-2 focus:ring-primary ${
            hasError ? "border-error focus:ring-error" : "border-border"
          }`}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        {hasError && (
          <p id={errorId} className="text-sm font-medium text-error">
            {error[0]}
          </p>
        )}
      </div>
    );
  }
);
FormSelect.displayName = "FormSelect";

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  description?: string;
  error?: string[];
};

export const FormTextarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, description, error, className, id: externalId, required, rows = 4, ...props }, ref) => {
    const internalId = useId();
    const id = externalId || internalId;
    const descriptionId = `${id}-desc`;
    const errorId = `${id}-error`;
    const hasError = !!error?.length;

    const describedBy = [
      description ? descriptionId : null,
      hasError ? errorId : null,
    ].filter(Boolean).join(" ") || undefined;

    return (
      <div className={`space-y-1 ${className || ""}`}>
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label} {required && <span aria-hidden="true" className="text-error">*</span>}
        </label>
        {description && (
          <p id={descriptionId} className="text-sm text-muted">
            {description}
          </p>
        )}
        <textarea
          id={id}
          ref={ref}
          rows={rows}
          required={required}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby={describedBy}
          className={`block w-full rounded-md border p-2 focus:ring-2 focus:ring-primary ${
            hasError ? "border-error focus:ring-error" : "border-border"
          }`}
          {...props}
        />
        {hasError && (
          <p id={errorId} className="text-sm font-medium text-error">
            {error[0]}
          </p>
        )}
      </div>
    );
  }
);
FormTextarea.displayName = "FormTextarea";

type CheckboxProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
  error?: string[];
};

export const FormCheckbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, error, className, id: externalId, ...props }, ref) => {
    const internalId = useId();
    const id = externalId || internalId;
    const descriptionId = `${id}-desc`;
    const errorId = `${id}-error`;
    const hasError = !!error?.length;

    const describedBy = [
      description ? descriptionId : null,
      hasError ? errorId : null,
    ].filter(Boolean).join(" ") || undefined;

    return (
      <div className={`flex items-start gap-3 ${className || ""}`}>
        <div className="flex h-11 items-center">
          <input
            type="checkbox"
            id={id}
            ref={ref}
            aria-invalid={hasError ? "true" : undefined}
            aria-describedby={describedBy}
            className="h-5 w-5 rounded border-border text-primary focus:ring-2 focus:ring-primary"
            {...props}
          />
        </div>
        <div className="flex flex-col justify-center min-h-[44px]">
          <label htmlFor={id} className="text-sm font-medium text-ink cursor-pointer">
            {label}
          </label>
          {description && (
            <p id={descriptionId} className="text-sm text-muted">
              {description}
            </p>
          )}
          {hasError && (
            <p id={errorId} className="text-sm font-medium text-error">
              {error[0]}
            </p>
          )}
        </div>
      </div>
    );
  }
);
FormCheckbox.displayName = "FormCheckbox";

export function ErrorSummary({ errors, message }: { errors?: Record<string, string[]>, message?: string }) {
  const summaryRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if ((errors && Object.keys(errors).length > 0) || message) {
      summaryRef.current?.focus();
    }
  }, [errors, message]);

  if ((!errors || Object.keys(errors).length === 0) && !message) {
    return null;
  }

  return (
    <div
      ref={summaryRef}
      tabIndex={-1}
      role="alert"
      className="mb-6 border-l-4 border-error bg-error/10 p-4 outline-none focus:ring-2 focus:ring-error"
    >
      <h2 className="text-lg font-bold text-error">There is a problem</h2>
      {message && <p className="mt-1 text-sm text-error font-medium">{message}</p>}
      {errors && Object.entries(errors).length > 0 && (
        <ul className="mt-2 list-inside list-disc text-sm text-error">
          {Object.entries(errors).map(([field, msgs]) => (
            msgs.map((msg, idx) => (
              <li key={`${field}-${idx}`}>
                <a href={`#${field}`} className="underline hover:no-underline focus:outline-none focus:ring-2 focus:ring-error">
                  {msg}
                </a>
              </li>
            ))
          ))}
        </ul>
      )}
    </div>
  );
}

export function SuccessSummary({ message }: { message?: string }) {
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (message) {
      summaryRef.current?.focus();
    }
  }, [message]);

  if (!message) return null;

  return (
    <div
      ref={summaryRef}
      tabIndex={-1}
      role="status"
      className="mb-6 border-l-4 border-primary bg-primary/10 p-4 outline-none focus:ring-2 focus:ring-primary"
    >
      <h2 className="text-lg font-bold text-primary">Success</h2>
      <p className="mt-1 text-sm font-medium text-primary">{message}</p>
    </div>
  );
}
