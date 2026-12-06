import toast, { type ToastOptions } from "react-hot-toast";

const baseOptions: ToastOptions = {
  duration: 4000,
  style: {
    border: "1px solid rgba(245,243,238,0.12)",
    borderRadius: "10px",
    background: "#151515",
    color: "#F5F3EE",
    boxShadow: "0 10px 30px rgba(245,243,238,0.12)",
  },
};

export function showSuccess(message: string, options?: ToastOptions) {
  return toast.success(message, {
    ...baseOptions,
    ...options,
  });
}

export function showError(message: string, options?: ToastOptions) {
  return toast.error(message, {
    ...baseOptions,
    ...options,
  });
}

export function showPromise<T>(
  promise: Promise<T>,
  messages: {
    loading: string;
    success: string | ((value: T) => string);
    error: string | ((error: unknown) => string);
  },
  options?: ToastOptions
) {
  return toast.promise(
    promise,
    {
      loading: messages.loading,
      success: messages.success,
      error: messages.error,
    },
    {
      ...baseOptions,
      ...options,
    }
  );
}
