const express = require("express");
const router = express.Router();
const controller = require("../controllers/productController");

router.route("/")
  .get(controller.getProducts)
  .post(controller.createProduct);

router.route("/:id")
  .get(controller.getProductById)
  .put(controller.updateProduct)
  .delete(controller.deleteProduct);

module.exports = router;
