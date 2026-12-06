// Dark brand inputs for MUI TextFields across auth, dashboard and admin forms.
export const softInputStyles = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#0A0A0A",
    borderRadius: "16px",
    color: "#F5F3EE",
    "& fieldset": { border: "1px solid rgba(245, 243, 238, 0.12)" },
    "&:hover fieldset": { borderColor: "rgba(245, 243, 238, 0.25)" },
    "&.Mui-focused fieldset": { border: "1px solid #F5B83D" },
    "&.Mui-focused": {
      boxShadow: "0 0 0 4px rgba(245, 184, 61, 0.12)",
    },
  },
  "& .MuiInputLabel-root": {
    color: "#A3A09A",
    fontSize: "14px",
  },
  "& .MuiInputLabel-root.Mui-focused": {
    color: "#F5B83D",
  },
  "& .MuiFormHelperText-root": {
    color: "#6E6B66",
  },
};

/** Primary gold submit button for MUI forms. */
export const goldButtonStyles = {
  backgroundColor: "#F5B83D",
  color: "#1A1200",
  paddingY: "14px",
  borderRadius: "999px",
  textTransform: "none",
  fontWeight: 600,
  fontSize: "15px",
  "&:hover": { backgroundColor: "#FFCB5C" },
  "&.Mui-disabled": { backgroundColor: "rgba(245, 184, 61, 0.5)", color: "#1A1200" },
};
