---
name: rrm-accept-terms
description: Complete the Accept terms of service step of Reader Revenue Manager Express Setup. Only shown when the publication has not accepted the terms yet. Used as a step by Site Kit QA journeys.
---

# Accept the terms of service

**Before you start:** the Express Setup step rail shows **Accept terms of service** as the current
step. If the flow skipped this step, log it as **Skipped** and move on.

## Do

1. Check the screen against the first part of **Expect**.
2. Scroll through the terms of service panel with the mouse wheel.
3. Leave the **Publication status** on **For profit**.
4. Leave the marketing checkbox as it is.
5. Click **I agree**.

## Expect

On the step:

-   The heading "Terms of service" and a **Learn more** link.
-   The terms are shown in a scrollable panel inside Site Kit, not on another site.
-   **For profit** is selected by default. A **Non-profit** option is also there, with a note that
    Reader Revenue Manager does not offer subscription or contribution features for non-profit
    publishers.
-   An optional checkbox reading "Yes, send me customized help, performance suggestions and product
    updates for Reader Revenue Manager".

After clicking **I agree**:

-   The flow moves on to **Publication policies**, and **Accept terms of service** is ticked in the
    step rail.

## Known issues

Straight after a new publication is created, **I agree** can fail with an error. If that happens,
wait 10 seconds and click **I agree** again. Log it only if the second attempt also fails.
