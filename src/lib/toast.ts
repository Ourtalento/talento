import toast, { type ToastOptions } from "react-hot-toast";

const baseOptions: ToastOptions = {
  duration: 4000,
  style: {
    border: "1px solid rgba(37,37,37,0.12)",
    borderRadius: "10px",
    background: "#fffbf8",
    color: "#252525",
    boxShadow: "0 10px 30px rgba(37,37,37,0.12)",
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
