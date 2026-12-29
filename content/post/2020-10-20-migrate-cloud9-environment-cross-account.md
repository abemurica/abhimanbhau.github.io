---
categories:
- AWS
date: '2020-10-20T23:34:00Z'
seo:
  date_modified: 2020-10-20 23:34:00 -0600
tags:
- AWS
- ec2
- cloud9
- ubuntu cloud9
- Amazon
- howto
- EC2
- Cloud9
- Ubuntu
- ubuntu cloud9
- cross account
title: Migrate Ubuntu-based Cloud9 instance across AWS accounts
toc: true
---

## Migrate an Ubuntu-based Cloud9 instance across AWS accounts

The steps in this [migration guide](https://blog.ilearnaws.com/2020/07/25/how-do-i-move-a-cloud9-environment-from-one-aws-account-to-another/) do not work for Ubuntu-based Cloud9 instances. On Ubuntu, the root volume is mounted at `/dev/sda1`. Even if you adjust the mount point from `/dev/xvda` to `/dev/sda1`, the Cloud9 console gets stuck on connecting and times out.

![Cross-account Ubuntu Cloud9 migration workflow via AMI and SSH](/images/diagrams/cloud9-cross-account.png)

Use these steps instead:

1. Create an AMI from the existing EC2 instance and update its permissions to share it with the second AWS account.
2. In the second account's EC2 console, launch a new EC2 instance from that AMI. Select an existing key pair or create a new one.
3. Connect to the new EC2 instance from your machine.
4. Open the Cloud9 console in the new account, choose "Create and run in remote server", copy the public RSA key, and append it to `~/.ssh/authorized_keys` on the new instance.
5. Under advanced settings, set the environment path to `~/environment`.
6. Click Next step. Cloud9 connects to the instance and opens with your previous projects intact.
