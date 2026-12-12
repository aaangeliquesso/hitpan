# Hitpan

Hitpan is a minimalist mobile app for tracking cosmetics and product usage throughout a Project Pan journey, while managing a mindful wishlist designed to curb impulse spending. Its intentional beauty routine design system uses clear visual cues to help users reflect on what they own, what they need, and what they choose to finish.

## Mindful-Spending Design System

HitPan uses color consistently to distinguish purchase decisions and progress:

- **Deep Burgundy (`#7A2033`)** signals caution and expenses. It is used for Bought switches, bought counter badges, and in-progress percentages and progress bars.
- **Sage Green (`#4A7C59`)** signals validated choices and completion. It is used for Need switches, finished 100% progress bars and percentage text, and gift tags.

These color roles support a more deliberate beauty routine without obscuring product or wishlist information.

## Features

### Project Pan Tracker

- View products in **All**, **In Progress**, and **Finished** status filters, alongside category filters.
- Record product usage with progress photos and custom percentage updates.
- Confirm 100% completion, receive a congratulatory message, and correct the latest progress entry if needed.
- Track the current completion percentage for each product.
- At exactly 100%, the percentage text and finished progress bar use Sage Green; in-progress values and bars use Deep Burgundy.
- Open product details to review product information, update its rating, and browse progress history.
- Enter selection mode to select multiple products or all visible products and delete them with confirmation.
- Use confirmation prompts to protect unsaved progress-log changes.

### Wishlist and Impulse-Control Planner

- Filter wishlist entries by year and, for the selected year, by available months.
- Include the account's starting year, years with records, and the current year in the available year filter.
- Organize entries into calendar-ordered month groups, with the newest entries first within each month.
- Number rows in descending order using the `#` column.
- Use side-by-side Bought and Need switches to distinguish purchases from intentional needs.
- See synchronized total and bought counters at both the year and month level.
- Load additional wishlist entries with pagination.
- Long-press wishlist entries to select multiple items for confirmed deletion.

### Analytics

- Switch between Project Pan and Wishlist analytics.
- Review yearly Project Pan cohorts with average progress, finished and active counts, category averages, star-rating summaries, and typical finish/rotation durations.
- Review yearly Wishlist totals and monthly bought-versus-resisted percentages.
- Expand yearly Project Pan cards and yearly Wishlist records to reveal detailed metrics and monthly entries.
- Use accessible segmented controls and screen reader labels throughout the analytics experience.

## Screens

- **Splash and authentication:** app launch, sign-in, and sign-up.
- **Wishlist tab:** 2026 mindful spending overview, year filtering, chronological day cards, and Bought/Need switches.
- **Project Pan tab:** product list, status and category filters, product creation, and 2026 insights.
- **Product details:** product information, rating, completion progress, and progress logs.
- **User profile:** account email, log out, and permanent account deletion.

## Tech Stack

- React Native with Expo and Expo Router
- TypeScript
- Supabase for database, authentication, and storage
- Expo Secure Store for secure credential storage
- Expo Image Picker for product and progress photos
- React Hook Form and Zod for form handling and validation

## Project Structure

```text
hitpan/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx
│   │   ├── index.tsx
│   │   ├── profile.tsx
│   │   └── wishlist.tsx
│   ├── auth/
│   │   ├── _layout.tsx
│   │   ├── login.tsx
│   │   └── signup.tsx
│   ├── product/
│   │   └── [id].tsx
│   ├── _layout.tsx
│   └── index.tsx
├── src/
│   ├── lib/
│   │   └── supabase.ts
│   ├── modules/
│   │   ├── auth/
│   │   ├── profile/
│   │   ├── project-pan/
│   │   └── wishlist/
│   ├── shared/
│   │   ├── components/
│   │   └── ui/
│   └── types/
│       └── index.ts
├── logo/
├── .gitignore
├── app.json
├── eas.json
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

## Prerequisites

- Node.js 18 or newer, using a version supported by the installed Expo SDK
- npm or Yarn
- Expo CLI, available through the project's Expo tooling (`npx expo`)
- A Supabase project with the database, authentication, and storage configured for the app
- Expo Go or an Android emulator for Android development; an iOS simulator requires macOS and Xcode

## Setup

1. Clone the HitPan repository using your preferred Git client, then change into the project directory:

   ```bash
   cd hitpan
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root and set your Supabase project values:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

   Replace the placeholder values with your Supabase project configuration.
   Do not commit `.env` files or real credentials to the repository.

4. Apply the SQL migration in `supabase/migrations` to your Supabase project:

   ```bash
   npx supabase db push
   ```

   The migration enables RLS for every application table, creates owner-only
   policies, makes `progress-photos` private, and secures account deletion.
   Never use the Supabase service-role key in the Expo app.

## Run the App

Start the Expo development server:

```bash
npm start
```

Launch directly on a platform:

```bash
npm run android
npm run ios
npm run web
```

The iOS command requires macOS with Xcode installed. You can also use the Expo development server to open the app in Expo Go on a compatible device.

## License

This project is licensed under the ISC License. See the `license` field in `package.json`.

## Contact

For questions, feedback, or collaboration, open an issue in the HitPan repository.
