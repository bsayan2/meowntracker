export type SpendingEvent = {
  id: string;
  name: string;
  icon: string;
  status: "open" | "closed";
  createdAt: string;
};

export const eventIcons = [
  { icon: "🎯", label: "Goal" },
  { icon: "✈️", label: "Travel" },
  { icon: "💍", label: "Celebration" },
  { icon: "🏠", label: "Home" },
  { icon: "🎉", label: "Occasion" },
  { icon: "🎓", label: "Education" },
];
