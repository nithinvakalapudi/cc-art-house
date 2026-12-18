# Commerce release checks

Use a staging database, a dedicated test painting with stock, a new customer,
a customer with a previous order, and owner, editor, and read-only admin accounts.
Record the deployment and order ID for each run.

1. Add the painting to the cart while signed out. Start checkout, request and
   resend the email code, then enter the latest code. Confirm checkout opens
   with the same cart items and quantities.
2. Confirm the new customer sees and can apply WELCOME10 for 10% off. Confirm
   the returning customer cannot apply it even by entering it manually.
   Block the offer-list request once and verify the retry action recovers.
3. Enter a deliverable PIN and place a COD order on a throttled connection.
   Tap Place order twice and retry once after a simulated lost response.
   Confirm one order, one stock deduction, and matching customer/admin totals.
4. Open that order as an editor. Confirm the delivery details, save a status
   change and tracking link, then reload both admin and My Orders to verify
   persistence. Confirm a read-only admin cannot save edits or manage the team.
5. Cancel an eligible test order from My Orders. Verify admin sees the resulting
   status and that repeated cancellation does not change inventory twice.
6. At 320, 375, and 430 CSS pixels in both admin themes, check the Team page,
   order form, and logout dialog. Confirm labels are legible, the page does not
   scroll horizontally, and both logout dialog actions can be reached.
7. On a throttled mobile connection, open the home page and scroll to the
   museum. Record hero LCP and time until the gallery becomes interactive.
   Confirm an artwork preview is visible during startup and Shop navigation
   remains responsive.

## Personalized gift checkout

Use an isolated QA listing and customer. Use a synthetic photo and a test inbox.

1. In Admin, save a gift with a main photo, two gallery photos, and four distinct sizes with different prices. Reopen the listing and verify all photos and prices persisted.
2. Open the product at a narrow mobile width and desktop width. Confirm that each thumbnail changes the main photo, that the selection is visible, and that the page has no horizontal overflow. Check a single-photo listing for a full-width image with no thumbnail rail.
3. While signed out, choose the second size and sign in. Verify the selected size survives and its discounted price is shown. Upload the test photo and verify the selected size and price in the cart.
4. Change that size's price in Admin while the item is in the cart. Attempt COD checkout with the old price. Verify no order is created, the updated subtotal appears, and any applied coupon is cleared for review.
5. Submit again after reviewing the new total. Verify the confirmation and Admin order show the selected size and new unit price. Open the private photo and check that it is the uploaded image.
6. Cancel the QA order and verify that the gift remains available. Repeat any retry checks using the same checkout attempt so the test cannot create duplicate orders.
