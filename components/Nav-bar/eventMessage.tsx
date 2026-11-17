import { CheckCircle2Icon } from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"

type EventMessageProps = {
    title: string;
    description?: string;
}

export function EventMessage({ title, description }: EventMessageProps) {

  return (
    <Alert className="max-w-md bg-green-400 relative overflow-hidden right-0 bottom-0">
      <CheckCircle2Icon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {description
          ? description
          : "Your action has been saved Successfully. Changes will be reflected immediately."}
      </AlertDescription>
    </Alert>
  );
}
