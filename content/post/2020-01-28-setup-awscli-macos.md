---
categories:
- AWS
- macOS
date: '2020-01-28T18:30:00Z'
seo:
  date_modified: 2020-06-08 19:27:30 -0500
tags:
- AWS
- macOS
- terminal
- zsh
- Amazon
- akolte
- howto
title: macOS awscli setup guide
toc: true
---

## macOS AWS CLI setup guide

The AWS Command Line Interface (CLI) is an open-source tool for interacting with AWS services from your shell. These steps install the AWS CLI on macOS and enable zsh autocomplete.

> Note: Follow my [guide on setting up oh-my-zsh and Homebrew](https://abemurica.github.io/posts/setup-oh-my-zsh-macos/) before starting.

### Install AWS CLI

1. Install `awscli` with Homebrew:

```bash
brew install awscli
```

2. Verify the installation:

```bash
aws --version
```

3. Open `~/.zshrc`:

```bash
vim ~/.zshrc
```

Add this line to the end of the file:

```bash
source /usr/local/share/zsh/site-functions/_aws
```

4. After sourcing `~/.zshrc`, press `Tab` to use command autocomplete.
