---
categories:
- AWS
- EC2
date: '2020-06-14T07:27:40Z'
tags:
- AWS
- EC2
- OpenVPN
- VPN
- Free VPN
- India VPN
- Networking
- How-to
title: Set up a free OpenVPN server on AWS EC2
toc: true
---

Many commercial VPN services have unclear logging and data-handling policies. You can run your own OpenVPN Access Server on an AWS EC2 Free Tier instance instead. This walkthrough hosts the server in AWS's Mumbai (India) region (`ap-south-1`).

## Prerequisites

- An AWS account with Free Tier access ([sign up here](https://aws.amazon.com/free/?all-free-tier.sort-by=item.additionalFields.SortRank&all-free-tier.sort-order=asc)).
- Basic familiarity with AWS EC2.

## 1. Launch an EC2 instance

1. Open the AWS EC2 dashboard in the Mumbai (`ap-south-1`) region: [EC2 Dashboard](https://ap-south-1.console.aws.amazon.com/ec2/v2/home?region=ap-south-1#Home:).

2. Click "Launch instance".
   ![Launch Instance](/images/vpn/vpn_server%20(2).jpg "Click 'Launch Instance' to begin")

3. In AWS Marketplace, search for `openvpn`.
   ![Search OpenVPN in AWS Marketplace](/images/vpn/vpn_server%20(3).jpg "Search for 'OpenVPN Access Server'")

4. Select and subscribe to "OpenVPN Access Server". The license is free for one connected device.

5. Choose the `t2.micro` instance type (Free Tier eligible).
   ![Select t2.micro instance type](/images/vpn/vpn_server%20(5).jpg "Ensure 't2.micro' is selected for Free Tier eligibility")

6. Review the configuration and click "Launch".
   ![Launch Instance Confirmation](/images/vpn/vpn_server%20(6).jpg "Confirm and launch your EC2 instance")

7. Select an existing SSH key pair or create a new one. On Windows with PuTTY, convert the `.pem` key file to `.ppk` using PuTTYgen.
   ![Create or Use Key Pair](/images/vpn/vpn_server%20(7).jpg "Choose or create a key pair for SSH access")

8. Wait 2 to 3 minutes for the instance to finish initializing.
   ![Instance Launching](/images/vpn/vpn_server%20(8).jpg "Monitor the instance launch status")

## 2. Configure OpenVPN Access Server

1. Once the instance is running, get the SSH command from the EC2 console's "Connect" dialog or copy the instance's public IP address.

2. Connect over SSH as the `openvpnas` user.
   ![Login as openvpnas](/images/vpn/vpn_server%20(9).jpg "SSH into the instance using the 'openvpnas' user")

3. On first login, the OpenVPN Access Server configuration wizard starts automatically. Walk through the prompts with these choices:

   ```bash
   OpenVPN Access Server
   Initial Configuration Tool
   ------------------------------------------------------
   Please enter 'yes' to indicate your agreement [no]: yes

   Once you provide a few initial configuration settings,
   OpenVPN Access Server can be configured by accessing
   its Admin Web UI using your Web browser.

   Will this be the primary Access Server node?
   (enter 'no' to configure as a backup or standby node)
    Press ENTER for default [yes]:

   Please specify the network interface and IP address to be
   used by the Admin Web UI:
   (1) all interfaces: 0.0.0.0
   (2) eth0: 172.31.35.209 # (Note: Your IP address will differ)
   Please enter the option number from the list above (1-2).
    Press Enter for default [1]:

   Please specify the port number for the Admin Web UI.
    Press ENTER for default [943]:

   Please specify the TCP port number for the OpenVPN Daemon
   > Press ENTER for default [443]:

   Should client traffic be routed by default through the VPN?
    Press ENTER for default [no]: yes

   Should client DNS traffic be routed by default through the VPN?
    Press ENTER for default [no]: yes

   Use local authentication via internal DB?
    Press ENTER for default [yes]:

   Private subnets detected: ['172.31.0.0/16']

   Should private subnets be accessible to clients by default?
    Press ENTER for EC2 default [yes]:

   To initially login to the Admin Web UI, you must use a
   username and password that successfully authenticates you
   with the host UNIX system (you can later modify the settings
   so that RADIUS or LDAP is used for authentication instead).

   You can login to the Admin Web UI as "openvpn" or specify
   a different user account to use for this purpose.

   Do you wish to login to the Admin UI as "openvpn"?
    Press ENTER for default [yes]:

    Please specify your Activation key (or leave blank to specify later):


   Initializing OpenVPN...
   # ... (output truncated for brevity) ...
   Starting openvpnas...

   **NOTE**: Your system clock must be correct for **OpenVPN Access Server** to perform correctly. Please ensure that your time and date are correct on this system.

   **Initial Configuration Complete!**

   You can now continue configuring **OpenVPN Access Server** by directing your Web browser to this URL:

   `https://YOUR_INSTANCE_IP:943/admin`
   Login as "openvpn" with the same password used to authenticate to this UNIX host.

   During normal operation, **OpenVPN AS** can be accessed via these URLs:
   **Admin UI**: `https://YOUR_INSTANCE_IP:943/admin`
   **Client UI**: `https://YOUR_INSTANCE_IP:943/`

   See the Release Notes for this release at:
      [https://openvpn.net/vpn-server-resources/release-notes/](https://openvpn.net/vpn-server-resources/release-notes/)
   ```

   Replace `YOUR_INSTANCE_IP` with your EC2 instance's public IP address.

4. Set a password for the `openvpn` user (used to sign in to the Admin Web UI):

   ```bash
   sudo passwd openvpn
   ```
   ![OpenVPN Password Setup](/images/vpn/vpn_server%20(10).jpg "Set a secure password for the 'openvpn' user")

## 3. Set up the OpenVPN client

1. Open `https://YOUR_INSTANCE_IP:943/admin` in a browser.

2. Sign in with the username `openvpn` and the password you set in the previous step.

3. Download the OpenVPN client for your operating system from the portal.
   ![OpenVPN Client Download](/images/vpn/vpn_server%20(12).jpg "Download the OpenVPN client for your OS")

4. Install the client. If the connection profile does not load automatically, download the client profile from the portal and import it into the OpenVPN client.
   ![OpenVPN Client Profile Import](/images/vpn/vpn_server%20(13).jpg "Importing the OpenVPN client profile")
   ![OpenVPN Client Connection](/images/vpn/vpn_server%20(14).jpg "Connecting to the VPN server")

## 4. Verify the connection

Once connected, check your public IP address and geolocation to confirm traffic is routing through Mumbai, India:

* ![VPN Connection Status 1](/images/vpn/vpn_server%20(15).jpg "Successful VPN connection")
* ![VPN Connection Status 2](/images/vpn/vpn_server%20(16).jpg "VPN connection details")
* ![VPN Connection Status 3](/images/vpn/vpn_server%20(17).jpg "IP address showing Mumbai, India")
* ![VPN Connection Status 4](/images/vpn/vpn_server%20(18).jpg "Geo-location verification")
