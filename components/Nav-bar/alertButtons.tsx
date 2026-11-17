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
            {/* forceBackdrop: this alert is usually opened from inside the contact
                drawer, which makes it a nested modal Base UI would otherwise skip
                the backdrop and leave the drawer behind it clickable. */}
            <AlertDialogContent size="sm" forceBackdrop>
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
