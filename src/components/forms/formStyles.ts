export const softInputStyles = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#FFF7F0",
    borderRadius: "10px",
    "& fieldset": { border: "none" },
    "&:hover fieldset": { border: "none" },
    "&.Mui-focused fieldset": { border: "none" },
    "&.Mui-focused": {
      boxShadow: "0 0 0 2px rgba(0,0,0,0.08)",
      backgroundColor: "#FFFDFC",
    },
  },
  "& .MuiInputLabel-root": {
    color: "#786C5C",
    fontSize: "14px",
  },
  "& .MuiInputLabel-root.Mui-focused": {
    color: "#6B7280",
  },
};
