import { hardPull } from "@/db";
import { toast } from "sonner";

const HardSyncButton = () => {
    const handleSync = async () => {
        try {
            await hardPull();
            toast.success("Pulled");
        } catch (err) {
            toast.error(`Pull error: ${err}`);
            console.log(err);
        }
    }

    return (
        <button
            className="flex w-fit px-2 justify-center items-center bg-amber-700"
            onClick={handleSync}
        >
            <p className="font-dongle text-2xl font-bold">
                hard sync
            </p>
        </button>
    );
};

export default HardSyncButton;