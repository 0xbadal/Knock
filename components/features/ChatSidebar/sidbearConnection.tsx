import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { InfoIcon } from "lucide-react"

/**
 * 
 * @dev This function shows the alert based on user internet connection
 * @dev This shows whather user is online or offline based on internet connection.
 */
export function InternetConnectivity({ isConnected }: { isConnected: boolean }) {
  return (
    <>
      {!isConnected &&
        <div className="grid w-full max-w-md items-start gap-4 pb-1">
          <Alert className="text-destructive">
            <InfoIcon />
            <AlertTitle>Connection lost</AlertTitle>
            <AlertDescription>
              Your device is&apos;nt connected, please make sure to connect to internet.
            </AlertDescription>
          </Alert>
        </div>
      }
    </>
  );
}
