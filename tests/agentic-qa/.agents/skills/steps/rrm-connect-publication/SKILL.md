---
name: rrm-connect-publication
description: Complete the Connect publication step of Reader Revenue Manager Express Setup by choosing an existing publication. Used as a step by Site Kit QA journeys.
---

# Connect an existing publication

**Before you start:** you are on the Express Setup screen, and the Google test account has at least
one Reader Revenue Manager publication. The journey tells you which publication to connect.

## Do

1. Check the screen against the first part of **Expect**.
2. Open the **Publication** dropdown and look at the choices.
3. If the account has more than one publication, choose a different one first. Check the Primary
   language and Home country update, and watch whether **Accept terms of service** appears in or
   disappears from the step rail.
4. Choose the publication the journey asks for.
5. Click **Connect existing publication**.

## Expect

On the step:

-   The first step in the rail reads **Connect publication** and is highlighted.
-   The heading "Connect your publication", a short description and a **Learn more** link.
-   A publication is already selected when the step loads.
-   Below the dropdown, the publication's Primary language and Home country are shown as names (for
    example "English" and "United States"), not codes like "en" or "US". They update when you
    change the publication.
-   A **Create new publication** link below the dropdown.
-   The step rail shows **Accept terms of service** only for a publication that has not accepted the
    terms yet.

After clicking **Connect existing publication**:

-   The button shows it is busy while saving.
-   The flow moves on: to **Accept terms of service** if the publication has not accepted them yet,
    otherwise straight to **Publication policies**.
-   **Connect publication** is ticked in the step rail.
