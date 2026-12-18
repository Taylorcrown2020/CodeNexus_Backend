DIAMONDBACK CODING UPDATE: privacy notice, consent tracking, stronger agreement terms

This zip includes everything from the previous update (templates, tax, Platinum
theme, fixes) as well, so you can deploy it whether or not you deployed that one.

WHERE EACH FILE GOES (inside your repo folder, e.g. C:\Users\taylo\WebsiteDeveloperProject)

  public\*.html                 -> public\           (replace; 32 pages)
  public\assets\consent.js      -> public\assets\    (new)
  every .js file at the top     -> the repo's top folder, next to package.json (replace)
      new ones: diamondback-consent.js, diamondback-email.js, diamondback-marketing.js
  migrations\*.sql              -> migrations\       (019 and 020; keep any you already have)

No new npm packages are needed.

UPLOAD FROM THE COMMAND PROMPT (cmd)

  1. Unzip this file into your Downloads folder.
  2. Copy the files:

     cd C:\Users\taylo\WebsiteDeveloperProject
     xcopy /Y /S "%USERPROFILE%\Downloads\Diamondback-Coding-privacy-update\public\*" public\
     copy /Y "%USERPROFILE%\Downloads\Diamondback-Coding-privacy-update\*.js" .
     copy /Y "%USERPROFILE%\Downloads\Diamondback-Coding-privacy-update\migrations\*.sql" migrations\

  3. Commit and push:

     git add -A
     git commit -m "Privacy notice, consent log, stronger service agreement terms"
     git push

  Render deploys on push. Migrations 019 and 020 run by themselves when the server starts.

WHAT MIGRATION 020 DOES
  - Creates the consent log (every answer to the website notice).
  - Adds consent fields to leads.
  - Marks every agreement that is already signed as "terms version 1" so it keeps
    showing exactly what the customer signed. Everything new or unsigned gets the
    stronger version 2 terms.

OPTIONAL SETTINGS (Render > Environment)
  COMPANY_COUNTY    the county named for court venue in agreements (currently Travis County)
  CONSENT_SALT      any long random text; used to scramble IP addresses in the consent log
