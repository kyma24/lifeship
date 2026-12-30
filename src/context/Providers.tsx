import { AuthProvider } from "./AuthContext"
import { BottomSheetProvider } from "./BottomSheetContext";

const Providers = ({ children }: React.PropsWithChildren) => {
    return (
        <AuthProvider>
            <BottomSheetProvider>
                {children}
            </BottomSheetProvider>
        </AuthProvider>
    );
};

export default Providers;