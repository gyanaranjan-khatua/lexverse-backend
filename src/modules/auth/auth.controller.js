
import { loginAdmin } from "./auth.service.js";

export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const result = await loginAdmin(email, password);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: result
        });

    } catch (error) {
        if (error.message === "Invalid email or password") {
            return res.status(401).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
};
export const logout = async (req, res, next) => {
    try {
        const token = req.headers.authorization.split(" ")[1];

        await logoutAdmin(token, req.admin);

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });

    } catch (error) {
        next(error);
    }
};