---
categories:
- github
date: '2023-01-07T16:00:00Z'
seo:
  date_modified: 2023-01-07 21:00:00 -0600
tags:
- jekyll
- algolia
- github pages
- github actions
title: Adding Algolia search to a Jekyll blog on GitHub Pages
toc: true
---

GitHub Pages serves Jekyll blogs as static HTML, so full-text search needs an external index. Algolia's free tier covers personal blogs, and a GitHub Action can update the index on every push.

![Automated Algolia indexing and browser search flow for a Jekyll blog](/images/diagrams/jekyll-algolia-pipeline.png)

## Why Jekyll on GitHub Pages

Jekyll compiles Markdown into static HTML, which loads fast and requires no database or backend server. Hosting it on GitHub Pages gives you free static hosting, Git version control for posts, Liquid templates and HTML includes for layouts, and build pipeline support for Sass, JavaScript minification, and image compression.

## Step 1: set up an Algolia account

1. Sign up at [Algolia](https://www.algolia.com/) (you can log in with GitHub).
2. Create a new application in the Algolia dashboard. The free tier covers personal blogs.
3. Copy these values from the dashboard:
   * Application ID
   * Index Name (you choose this, such as `blog_posts` or `search_index`)
   * Search-Only API Key (safe to expose in frontend code)
   * Admin API Key (private; never commit this to your repository)

## Step 2: set up your Jekyll blog on GitHub Pages

If you do not have a Jekyll site yet, create a GitHub repository named `your-github-username.github.io` and follow GitHub's guide on [creating a GitHub Pages site with Jekyll](https://docs.github.com/en/pages/setting-up-a-github-pages-site-with-jekyll/creating-a-github-pages-site-with-jekyll).

This blog uses the [Minimal Mistakes Jekyll theme](https://mmistakes.github.io/minimal-mistakes/), which includes built-in Algolia search templates.

## Step 3: configure Algolia in `_config.yml`

Add your Algolia settings to `_config.yml`, replacing the placeholders with your values:

```yaml
search_provider: algolia
algolia:
  application_id: YOUR_ALGOLIA_APPLICATION_ID
  index_name: search_index # Or whatever you named your index
  search_only_api_key: YOUR_ALGOLIA_SEARCH_ONLY_API_KEY
  files_to_exclude:
    - _pages/cookies.md
    - _pages/privacy.md
  # Add any other files or directories you want to exclude from indexing
```

Use your Search-Only API Key here. This key is embedded in your site's public JavaScript and can only run search queries.

## Step 4: automate indexing with GitHub Actions

Create `.github/workflows/algolia-indexing.yml` in the root of your repository:

```yaml
name: Algolia Indexing

on:
  push:
    branches:
      - main # Or master, depending on your default branch

jobs:
  index_algolia:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v2

      - name: Setup Ruby
        uses: ruby/setup-ruby@v1
        with:
          ruby-version: '3.1' # Or your Jekyll's Ruby version
          bundler-cache: true

      - name: Algolia Jekyll Bootstrap Action
        uses: abhimanbhau/algolia-jekyll-bootstrap@v1
        with:
          API_KEY: '${{ secrets.ALGOLIA_ADMIN_API_KEY }}'
          # Ensure your _config.yml has the correct application_id and index_name
```

On every push to `main`, this workflow checks out the repository on `ubuntu-latest`, installs Ruby 3.1 with Bundler caching, and runs [`abhimanbhau/algolia-jekyll-bootstrap@v1`](https://github.com/abhimanbhau/algolia-jekyll-bootstrap) to build the Jekyll site and push records to Algolia using `secrets.ALGOLIA_ADMIN_API_KEY`.

## Step 5: store the Admin API Key in GitHub Secrets

1. Open your repository Settings on GitHub.
2. Go to Secrets > Actions in the left sidebar and click New repository secret.
3. Set Name to `ALGOLIA_ADMIN_API_KEY` (matching the workflow file) and paste your Algolia Admin API Key into Value.
4. Click Add secret.

## Step 6: commit and test

1. Add a new Markdown post in `_posts` (for example, `2023-11-01-my-new-post.md`), then commit and push to `main` (or `master`).
2. Open the Actions tab in your repository. Both the GitHub Pages deployment workflow and `Algolia Indexing` should run and finish without errors.
3. Open your live blog and search for text from the new post. You should see matching results with the "Powered by Algolia" attribution, and the record count in your Algolia dashboard should reflect your posts.
