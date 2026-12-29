---
categories:
- Web Development
date: '2020-06-11T10:34:00Z'
seo:
  date_modified: 2020-06-11 15:00:18 -0500
tags:
- MySQL
- PHP
- jQuery
- Abhiman Kolte
- Phonebook Project
- Web Application
- Contacts App
- PHP MySQL
- Web Development
title: PhoneBook application using MySQL and PHP
toc: true
---

## Overview

This phone book web application supports creating, updating, and deleting contacts through a responsive UI.

## Technologies used

- Front-end: HTML, Bootstrap 4, jQuery
- Back-end: MySQL, PHP, Apache Server

## Source code

The complete source code is on [GitHub](https://github.com/abhimanbhau/CS6360-DB-PhoneBookApplication).

## User interface walkthrough

### Landing page

![Landing Page](/images/phonebook/landingpage.png)

The landing page lists all existing contacts on the left with the details pane on the right. The Update and Delete buttons start disabled.

### Contact details

![Contact Details](/images/phonebook/contactdetails.png)

Clicking a contact loads its details on the right and enables the Update and Delete buttons.

### Update contact

![Update Contact Form](/images/phonebook/update.png)

Clicking Update opens a form to edit the contact. Clicking Save Changes stores the updates. You can add or remove phone numbers, addresses, and dates as needed.

### Contact creation

![Create New Contact Form](/images/phonebook/createnew.png)

To add a contact, click the create contact button, fill in the form, and click Save Changes.

### Progress bar

![Progress Bar](/images/phonebook/progressbar.png)

The yellow progress bar indicates the number of contacts retrieved for each query.

### Search bar

![Search by Zip Code](/images/phonebook/search.png)

The search window supports multiple field combinations. Searching by zip code returns all contacts in that zip code.

![Search by Zip and Area Code](/images/phonebook/search2.png)

Searching by zip code and area code together returns the contact matching both criteria.

![Search by Last Name](/images/phonebook/search3.png)

You can search by last name to narrow results further.

![Search by Address](/images/phonebook/search4.png)

When searching by address, separate terms with hyphens so the dynamic SQL query builder can distinguish each part.

![Search by First Name](/images/phonebook/search5.png)

If multiple entries match a first name, all of them are displayed.

![Search by Date of Birth](/images/phonebook/search6.png)

You can search by date of birth using the specified format.

![Search by City and State](/images/phonebook/search7.png)

You can also search by city and state.

## How to run the project

### Install a MAMP, WAMP, or LAMP stack

Download the free version of [MAMP](https://www.mamp.info/en/downloads/) (macOS), [LAMP](https://bitnami.com/stack/lamp/installer) (Linux), or [WAMP](https://www.wampserver.com/en/download-wampserver-64bits/) (Windows).

### Set up the MySQL database

- Create a MySQL database named `dbproject`.
- Run `Create.SQL` against that database.
- Import `contact.csv` using MySQL Workbench.

### PHP back-end setup

- Copy all PHP files and `index.html` from the project root into Apache's `htdocs` directory ([Apache setup reference](https://home.ubalt.edu/abento/linux/apache/apache-windows.shtml)).

### Front-end

- Once those steps are done, open `localhost:80` or `127.0.0.1:80` in a browser.

> Check the port configured for Apache during installation.

## Technical details

The back-end is written in PHP with MySQL as the database. Bootstrap 4 handles the responsive layout, and jQuery handles dynamic DOM updates.

The back-end exposes REST-style endpoints, where each PHP file serves data or runs a write operation:

1. `contact_details.php`: returns a contact's name, address, and dates as JSON for a given `Contact_ID`.
2. Creation endpoints (`create_address.php`, `create_date.php`, `create_contact.php`): create records and insert them into their respective tables.
3. Update endpoints (`update_address.php`, `update_date.php`, `update_contact.php`): modify existing records.
4. Delete endpoint (`delete_contact.php`): deletes contact data while respecting database constraints.
5. `index.html`: main HTML entry point for the application.
