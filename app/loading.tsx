import { Spinner } from "@/components/ui/spinner"

export default function loading() {
    return (
        <>
            <div className="flex h-screen items-center gap-6 justify-center">
                <Spinner className="size-6" />
            </div>
        </>
    );
}
