import { ButtonHTMLAttributes, forwardRef } from "react";
import { useFormStatus } from "react-dom";

type SubmitButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pendingText?: string;
};

export const SubmitButton = forwardRef<HTMLButtonElement, SubmitButtonProps>(
  ({ children, pendingText = "Saving...", disabled, className = "", ...props }, ref) => {
    const { pending } = useFormStatus();
    
    return (
      <button
        ref={ref}
        type="submit"
        disabled={pending || disabled}
        className={`inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-6 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        {...props}
      >
        {pending ? pendingText : children}
      </button>
    );
  }
);
SubmitButton.displayName = "SubmitButton";
