
import * as ProductService from "./product.service.js";

export const getProducts = async (req, res, next) => {
  try {
    const products = await ProductService.getProducts();

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

export const getProduct = async (req, res, next) => {
  try {
    const product = await ProductService.getProduct(req.params.id);

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const createProduct = async (req, res, next) => {
  try {
  const productData = {
  ...req.body,
  pack_size_grams: Number(req.body.pack_size_grams),
  quantity: Number(req.body.quantity),
  price: Number(req.body.price),
  currency: "USD",
  image: req.file
    ? `/uploads/products/${req.file.filename}`
    : null,
};

    const product = await ProductService.addProduct(productData);

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const existingProduct = await ProductService.getProduct(req.params.id);

    const productData = {
      ...req.body,
      pack_size_grams:
        req.body.pack_size_grams !== undefined
          ? Number(req.body.pack_size_grams)
          : existingProduct.pack_size_grams,
      quantity:
        req.body.quantity !== undefined
          ? Number(req.body.quantity)
          : existingProduct.quantity,
      price:
        req.body.price !== undefined
          ? Number(req.body.price)
          : existingProduct.price,

  currency: "USD",
      image: req.file
        ? `/uploads/products/${req.file.filename}`
        : existingProduct.image,
    };

    const product = await ProductService.editProduct(
      req.params.id,
      productData
    );

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    await ProductService.removeProduct(req.params.id);

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
