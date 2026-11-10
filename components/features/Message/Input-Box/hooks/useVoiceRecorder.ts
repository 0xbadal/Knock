"use client"

import { useRef, useState } from 'react';

export function useVoiceRecorder() {
    const [recording, setRecording] = useState<boolean | null>(null);
    const [record, setRecord] = useState<FormData | null>(null);
    const [recordBlob, setRecordBlob] = useState<Blob | null>(null);
    const recorderRef = useRef<MediaRecorder | null>(null);

    return { 
        recording, setRecording, record, setRecord, recordBlob, setRecordBlob, recorderRef
    };
}
