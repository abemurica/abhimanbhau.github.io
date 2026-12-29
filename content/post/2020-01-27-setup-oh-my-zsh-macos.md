---
categories:
- AWS
- macOS
date: '2020-01-27T21:34:00Z'
seo:
  date_modified: 2020-06-08 20:28:12 -0500
tags:
- AWS
- macOS
- terminal
- zsh
- Amazon
- akolte
- howto
title: macOS Oh-my-zsh installation guide
toc: true
---

## Set up oh-my-zsh on macOS

These steps cover installing Homebrew, iTerm2, and oh-my-zsh on macOS with a custom theme and plugins.

### Install Homebrew

1. Run this command in Terminal:

```bash
/usr/bin/ruby -e "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/master/install)"
```

2. When prompted to install macOS developer tools, accept the terms and continue.
3. Wait for the Homebrew installation to finish.
4. Verify the installation:

```bash
brew --version
```

### Install oh-my-zsh

1. Install iTerm2 to replace the default Terminal app:

```bash
brew install iterm
```

2. Install a custom terminal font ([font recommendations](https://www.slant.co/topics/7014/~fonts-to-use-in-a-terminal-emulator)).
3. Open iTerm2 Preferences -> Profiles -> Text and select the new font.
4. Install oh-my-zsh:
   1. Update zsh to the latest version from Homebrew:
      ```bash
      brew install zsh
      ```
   2. Change your default shell to zsh:
      ```bash
      chsh /bin/zsh
      ```
   3. Install oh-my-zsh using the [official instructions](https://ohmyz.sh/).
   4. Install the Pure theme:
      ```bash
      cd  ~/.oh-my-zsh/custom  &&  \
      git clone  https://github.com/sindresorhus/pure && \
      ln  -s  pure/pure.zsh-theme  .  &&  \
      ln  -s  pure/async.zsh  .
      ```
   5. Set the Pure theme to load on startup:
      ```bash
      vim ~/.zshrc
      # Set ZSH_THEME to ZSH_THEME=refined
      ```
5. Install optional zsh packages using `brew install <package-name>`:

* `zsh-autosuggestions`
* `zsh-completions`
* `zsh-git-prompt`
* `zsh-history-substring-search`
* `zsh-lovers`
* `zsh-navigation-tools`
* `zsh-syntax-highlighting`

### My setup

1. iTerm2
2. Color scheme: [iterm2-Snazzy](https://github.com/sindresorhus/iterm2-snazzy)
3. Font: [Hermit](https://pcaro.es/p/hermit/)
