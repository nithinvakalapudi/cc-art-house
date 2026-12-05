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
