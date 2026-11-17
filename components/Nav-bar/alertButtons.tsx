import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { OctagonExclamationPoint } from "lucide-react";

export type AlertButtonProps = {
    title: string;
    description?: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
}

export function AlertButton({
    title,
    description,
    open,
    onOpenChange,
    onConfirm
}:
    AlertButtonProps
) {

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent size="sm">
                <AlertDialogHeader>
                    <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
                        <OctagonExclamationPoint />
                    </AlertDialogMedia>
                    <AlertDialogTitle>{title}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Are you sure, you want to {title}. {description ? description : ""}. This action cannot be undone. Continue?
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel variant="outline">Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        onClick={onConfirm}
                    >
                        {title}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
