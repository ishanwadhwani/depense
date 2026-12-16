# Personal to-do notes

Moved here word for word from the bottom of `components/GroupAddExpense.tsx` when that component was replaced by `components/expenses/ExpenseFormModal.tsx` (December 2026). Nothing below was edited.

```text
// list1
// 1) we have to create toast for success and error  messages
// 2) we will remove arrow from "Who pays whom" then we will make a accordian - Expand and Collapse, the header or the front part will contain "User1 gets back rs(rupees sign) 'Total amount' (this will be from all the members of the group)" and when expended it shows (if one or more user then "user2 owes (total amount) to  user1" and below it "user3 owes (total amount) to user1" and so on.
// 3) why we didnt added edit feature to any create expense or create group and other places where it is needed.
// 4) make a sensible, accessible to all pages of our application and aesthetic
// 5) If someone owes someone less than 1 rs we can ignore that and give zero left.
// 6) explain why only group maker can delete an expense, imagine if I make a group and I make mistake either I should have that edit option which I mentioned before or I should have delete rights so think and add that task on point 6
// 7) Every necessary changes in UI of groups page
// 8) Create one option to delete groups or an option to leave a group. Only group owner can delete (there will always be a risk that if there are no expenses of group leader they may delete it but there can always be other expenses of other users) and if we create a group leave option (there will always be the risk/caution that if leader leaves the group then who will be able to delete any expense)
// 9) changing theme names to icons (small UI changes)
// 10) We need to add a button to simplify debts remember we discussed this feature, we have not added it yet
// 11) /groups/create this page is so blend no icons no proper UI implementation nothing so we need to work on this really hard.
// 12) /groups/create on this page only if I just name the group and press enter or create group button it just creates a group with logged in user (feature we added that logged in user should automatically the part of group) which is not usable I guess because only with owner what will be the use. So I am thinking to again give a edit option if by chance a user creates a group with himself then they can add later any member. I mean dont just take this example in general it should be a feature for example i made a group with 3 friends then I again needed to add 2 more friends, right now we do not any options.
// 13) on expenses page when we open modal to create expense why its UI so bad its translucent input fields do not match to theme and text is all dark in dark mode.
// 14) logic on create expense modal is all wrong when you create an expense from there for a group. What it is doing is that suppose there is a group name test and there are three members a (owner of group), b, c. b owes to a 100, b owes to c 100. Now when we add expense from expense modal on expense page so it does add an expense to other users, here just need you to check my logic before giving answers or solutions. 
// 10) We need to add a button to simplify debts remember we discussed this feature, we have not added it yet
// 11) /groups/create this page is so blend no icons no proper UI implementation nothing so we need to work on this really hard.
// 12) /groups/create on this page only if I just name the group and press enter or create group button it just creates a group with logged in user (feature we added that logged in user should automatically the part of group) which is not usable I guess because only with owner what will be the use. So I am thinking to again give a edit option if by chance a user creates a group with himself then they can add later any member. I mean dont just take this example in general it should be a feature for example i made a group with 3 friends then I again needed to add 2 more friends, right now we do not any options.
// 13) on expenses page when we open modal to create expense why its UI so bad its translucent input fields do not match to theme and text is all dark in dark mode.
// 14) logic on create expense modal is all wrong when you create an expense from there for a group. What it is doing is that suppose there is a group name test and there are three members a (owner of group), b, c. b owes to a 100, b owes to c 100. Now when we add expense from expense modal on expense page so it does add an expense to other users, here just need you to check my logic before giving answers or solutions. 
// 15) adding project to github
// 16) hosting the application
// 17) name, logo and more ideas
// 18) we also need a feature to record payments made by one user to another user for example if I paid 100 for my friend A and he pays me back the amount now we have to record this payment made by A to me. This will be done manually as we do in splitwise and maybe after sometime add a payment gateway to payment and record directly from there. User have to come to website and we will provide an option "settle up" => "record payment" => "payment made to user" then we will settle that payment automatically on groups/:id page, expenses page and wherever  needed so add those places in the list as well.
// 19) i need ideas to handle personal expenses page. What if a user makes 10s of expenses daily it will be a long list very soon. we have to handle this somehow, my ideas make record of pages as per date so it wont be cluttered at one place and obviously open to other better ideas.
// 20) implementation this idea(if we get users we will do this) - We will give users only 50 expenses to add per month and then we will make them pay to add more expenses per month like a subscription model. Same for groups we will limit them to total of 10 groups maybe less until they pay a small amount.


// Caught one more glitch or whatever add this in task list we will do it later assign it priority and return me the list with remaining task only but do this after completing the accordian code and whatever we discussed above. So if a paid for b 200 and afterwards b pays for a 200 then balances equal each other (perfectly fine) but the error comes in expenseList it is removing the expenses as balance gets cleared automatically. I think we should keep the list of expenses no matter if balances are settled or not, so we have to correct this. 
// One more task we will reduce the size how each expense looks in expenseList we will make each expense clickable which then shows all the details related to it.
// In balances it is not following the rule of if balance < 1 ignore it.

// If b makes a expense record which involes only a and not c but the shares are equal then right not we do not handle this logic, on click equally/equal shares we need to add an option/tab like feature in custom shares modal only if a user clicks on equal shares a modal opens (default equally) with two options/tabs above which says equally and custom (on custom default if user presses custom shares option). In equally you get to select which users to put in equal share and custom shares work same but a small twig (If b is not involved in an expense and the expense is between a and c, if a is creating that expense then they have to write 0 in b to not involve him. And in expense list we see b as 0 which is not right. We can implement a logic if unequal/custom shares and a user's share is 0 then we can show 'not involved').
// If user a pays 100 and split equally between himsself and b and then user b pays 100 and split equally with a all the amount should be settled up right? This is happening only in the case of simplify mode and not in raw. I am not saying it isnt correct but we can make it better by knowing internally that no ones anything to anyone in the group and display that.
```
