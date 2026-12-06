<p align="center">
  <img src="https://i.imgur.com/WdDUsDy.png" alt="KwelaKids logo" width="220" />
</p>

# KwelaKids

**One knowledge at a time.**

## 1. What the project does

KwelaKids is a web-based learning application that helps users explore **Filipino Sign Language (FSL)** through visual learning materials and guided activities. The current learning categories are **Alphabet**, **Numbers**, and **Greetings**. The app also includes learner accounts, tutorials, and category-based championship activities.

Visit the application: [kwela-kids-one.vercel.app](https://kwela-kids-one.vercel.app/)

## 2. Why the project is useful

KwelaKids brings FSL learning resources and practice activities together in one place. Its visual lessons and guided activities give learners a way to review signs, follow lessons, and practice at their own pace. It is a learning aid and does not replace instruction from qualified FSL educators.

## 3. How users can get started

### Use KwelaKids

Open the [KwelaKids website](https://kwela-kids-one.vercel.app/) and sign in or create an account to access the learning categories.

### Run the project locally

**Requirements:** Node.js 26.x and npm.

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/sedycotrill/KwelaKids.git
   cd KwelaKids
   npm ci
   ```

2. Create a root-level `.env.local` file with the Supabase frontend configuration:

   ```env
   VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Create a production build when needed:

   ```bash
   npm run build
   ```

The frontend uses Supabase for authentication and backend services. Do not put service-role keys, database passwords, SMTP credentials, or other private secrets in `VITE_` variables or client-side code.

## 4. Where users can get help

For bug reports, questions, or feature requests, open an issue in the [KwelaKids GitHub repository](https://github.com/sedycotrill/KwelaKids/issues). Include a clear description of the problem and steps to reproduce it; do not include passwords, API keys, or other private information.

## 5. Who maintains and contributes to the project

The repository is maintained by [@sedycotrill](https://github.com/sedycotrill), with contributions from the KwelaKids project collaborators. Contributions and fixes can be proposed through GitHub issues and pull requests.

Please confirm that you have permission to contribute or redistribute any learning videos, images, illustrations, audio, fonts, or other media you submit. No open-source license is currently included, so ask the maintainers before reusing or redistributing project code or assets.
