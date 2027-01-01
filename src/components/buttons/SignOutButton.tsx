import { signOut } from "@/utils/backend/auth";
import { toast } from "sonner";

const SignOutButton = () => {
    const handleSignout = async () => {
        try {
            await signOut();
        } catch (err) {
            toast.error(`Signout error: ${err}`);
            console.log(err);
        }
    }

    return (
        <button
            className="flex w-fit px-2 justify-center items-center bg-red-700"
            onClick={handleSignout}
        >
            <p className="font-dongle text-2xl font-bold">
                sign out
            </p>
        </button>
    );
};

export default SignOutButton;