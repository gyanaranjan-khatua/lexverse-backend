
import * as Product from "./product.model.js";

export const getProducts = async () => {
  return await Product.getAllProducts();
};

export const getProduct = async (id) => {
  const product = await Product.getProductById(id);

  if (!product) {
    throw new Error("Product not found");
  }

  return product;
};

export const addProduct = async (data) => {
  const packSize = Number(data.pack_size_grams);

  if (!Number.isInteger(packSize) || packSize <= 0) {
    throw new Error("Please enter a valid packet size in grams.");
  }

  return await Product.createProduct({
    ...data,
    pack_size_grams: packSize,
  });
};

export const editProduct = async (id, data) => {
  const existingProduct = await Product.getProductById(id);

  if (!existingProduct) {
    throw new Error("Product not found");
  }

  if (data.pack_size_grams !== undefined) {
    const packSize = Number(data.pack_size_grams);

    if (!Number.isInteger(packSize) || packSize <= 0) {
      throw new Error("Please enter a valid packet size in grams.");
    }

    data.pack_size_grams = packSize;
  }

  return await Product.updateProduct(id, {
    ...data,
    currency: "USD",
  });
};

export const removeProduct = async (id) => {
  const existingProduct = await Product.getProductById(id);

  if (!existingProduct) {
    throw new Error("Product not found");
  }

  try {
    await Product.deleteProduct(id);
    return true;
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      throw new Error(
        "This product belongs to an existing order and cannot be deleted."
      );
    }

    throw error;
  }
};
