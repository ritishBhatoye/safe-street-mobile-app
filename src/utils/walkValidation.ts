import * as Yup from "yup";

export interface WalkFormValues {
  destination: string;
  estimatedTime: string;
  watchers: { name: string; phone: string }[];
}

export const initialWalkValues: WalkFormValues = {
  destination: "",
  estimatedTime: "30",
  watchers: [],
};

export const walkValidationSchema = Yup.object().shape({
  destination: Yup.string()
    .trim()
    .required("Destination is required")
    .min(3, "Destination must be at least 3 characters"),
  estimatedTime: Yup.number()
    .integer("Enter whole minutes")
    .required("Estimated time is required")
    .min(5, "Minimum 5 minutes")
    .max(480, "Maximum 8 hours"),
  watchers: Yup.array()
    .of(
      Yup.object().shape({
        name: Yup.string().trim().required(),
        phone: Yup.string()
          .matches(
            /^(?:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}|\+[1-9]\d{7,14}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i,
            "Use a watcher code, verified provider email or international phone",
          )
          .required(),
      }),
    )
    .test(
      "unique",
      "Choose each watcher only once",
      (items) => !items || new Set(items.map((i) => i.phone?.toLowerCase())).size === items.length,
    )
    .max(5, "Maximum 5 watchers allowed"),
});
