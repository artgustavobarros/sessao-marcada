import { useState } from "react";

export function useDialogState(initial = false) {
  const [open, setOpen] = useState(initial);
  return { open, setOpen, onOpenChange: setOpen };
}
