import { VoiceRecorderProps } from "@/components/features/Message/Input-Box/interface";
import { Mic, MicOff} from "lucide-react";

export function VoiceRecorder({ onRecorded, recording, setRecording, recorderRef }: VoiceRecorderProps) {

  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      onRecorded(new Blob(chunks, { type: "audio/webm" }));
    };
    recorder.start();
    recorderRef.current = recorder;
    setRecording(true);
  };

  const stop = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  return (
    <button
      type="button"
      aria-label={recording ? "Stop recording" : "Start recording"}
      onClick={recording ? stop : start}
      className={`
    group/mic relative inline-flex items-center justify-center
    flex h-10 w-10
    rounded-xl
    transition-all duration-200
    active:scale-95
    focus:outline-none focus:ring-2
    ${recording
          ? "bg-destructive/15 text-destructive hover:bg-destructive/25 focus:ring-destructive"
          : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground focus:ring-ring"
        }
  `}
    >
      {recording ? <MicOff size={19} /> : <Mic size={19} />}

      <span
        role="tooltip"
        className="
      pointer-events-none
      absolute bottom-full left-1/2 -translate-x-1/2 mb-2
      px-2 py-1 text-sm text-background bg-foreground rounded
      whitespace-nowrap
      opacity-0 invisible group-hover/mic:opacity-100 group-hover/mic:visible
      transition-opacity duration-200
      z-50
    "
      >
        {recording ? "Mic off" : "Mic on"}
      </span>
    </button>
  );
}
