
import * as OrderService from "./order.service.js";

export const createOrder = async (req, res, next) => {
    try {
        const order = await OrderService.createOrder(req.body);

        return res.status(201).json({
            success: true,
            message: "Order placed successfully",
            data: order
        });

    } catch (error) {
        if (
            error.message.includes("not found") ||
            error.message.includes("unavailable") ||
            error.message.includes("Insufficient stock") ||
            error.message.includes("different currencies")
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
};

export const getOrders = async (req, res, next) => {
    try {
        const orders = await OrderService.getOrders();

        return res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });

    } catch (error) {
        next(error);
    }
};

export const getOrder = async (req, res, next) => {
    try {
        const order = await OrderService.getOrder(req.params.id);

        return res.status(200).json({
            success: true,
            data: order
        });

    } catch (error) {
        if (error.message === "Order not found") {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
};

export const updateOrderStatus = async (req, res, next) => {
    try {
        const order = await OrderService.updateOrderStatus(
            req.params.id,
            req.body.order_status
        );

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully",
            data: order
        });

    } catch (error) {
        if (
            error.message === "Order not found" ||
            error.message.includes("cannot be changed") ||
            error.message.includes("cannot be reopened")
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
};
