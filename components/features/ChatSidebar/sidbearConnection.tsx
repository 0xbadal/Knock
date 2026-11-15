import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { InfoIcon } from "lucide-react"
import { SetStateAction, useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

/**
 * 
 * @dev This function shows the alert based on user internet connection
 * @dev This shows whather user is online or offline based on internet connection.
 */
export function InternetConnectivity() {
  const [isConnected, setIsConnected] = useState<SetStateAction<boolean> | null>(true);

  useEffect(() => {
    // Check initial status
    NetInfo.fetch().then(state => {
      setIsConnected(state.isConnected);
    });

    // Listen for changes
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsConnected(state.isConnected);
      if (!state.isConnected) {
      }
    });
    
    // Alert.alert('Internet Connection', 'You are offline.');
    return () => unsubscribe();
  }, []);

  return (
    <div className="grid w-full max-w-md items-start gap-4">
      <Alert className="text-red-400">
        <InfoIcon />
        <AlertTitle>Connection lost</AlertTitle>
        <AlertDescription>
          Your device is&apos;nt connected, please make sure to connect to internet.
        </AlertDescription>
      </Alert>
    </div>
  );
}
