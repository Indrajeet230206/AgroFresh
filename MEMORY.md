# AgroFresh Project Memory

- Added server-side validation for product fields (name, category, price, description, stock) in productController.js.
- Added ObjectId validation before any MongoDB queries using product ID.
- Validation rejects negative/zero price and stock, ensures required fields are present and have appropriate types.
- Both add and edit product endpoints now validate input and flash errors back to the form.
- Updated cart routes to allow both buyers and farmers to access cart, add-to-cart, checkout, and my-orders endpoints.
- Added validation in cart controller to prevent farmers from adding their own products to the cart or purchasing their own products during checkout.
- Updated auth controller sign‑up to restrict role input to 'buyer' or 'farmer', defaulting to 'buyer' for any other value (prevents self‑escalation to admin).
- Modified header to show Cart link for any authenticated user (buyer or farmer) and added a "My Purchases" link (`/my-orders`) for farmers to view their purchase history (buyer view), positioned beside the Cart link in the farmer block.
- Buyers see Cart and My Orders links in their respective block.
- Updated checkout logic (`controllers/cartController.js postCheckout`) to fetch the buyer's phone number from the registered User record (`req.session.userId`) instead of requiring it in the form; address remains a required input.
- Removed phone number input from the checkout form (`views/cart/cart.ejs`) so users only need to provide delivery address during checkout.