---
categories:
- AWS
- Lambda
date: '2020-06-08T18:30:00Z'
seo:
  date_modified: 2020-06-08 20:18:49 -0500
tags:
- Lambda
- AWS
- Fix
- troubleshooting
- aws lambda eni
- networking
- AWS ENI force delete
- akolte
- abhiman kolte
- howto
title: "Delete Lambda ENI - You are not allowed to manage 'ela-attach' attachments"
toc: true
---

## Unable to delete ENIs created by AWS Lambda

When you try to delete an Elastic Network Interface (ENI) created by AWS Lambda, AWS blocks the action with an error about not being allowed to manage `ela-attach` attachments.

![AWS Lambda Hyperplane ENI lifecycle and cleanup](/images/diagrams/lambda-hyperplane-eni.png)

### How AWS Lambda manages ENIs

When a Lambda function runs in a VPC to access VPC resources such as RDS, EC2, or ElastiCache instances, the Lambda service creates Hyperplane ENIs in your account using the function's execution role. These ENIs improve performance and avoid scaling the ENI count with the number of concurrent Lambda executions.

Source: [Improved VPC Networking for AWS Lambda Functions](https://aws.amazon.com/blogs/compute/announcing-improved-vpc-networking-for-aws-lambda-functions/)

### Why manual deletion fails

Lambda manages these ENIs, so you cannot delete them manually until the Lambda service releases them. Lambda releases and deletes an ENI once the last function using it is deleted or reconfigured to stop using it.

#### Solution

AWS provides a script that lists the functions and function versions using a given ENI: [Lambda ENI find and delete script](https://aws.amazon.com/premiumsupport/knowledge-center/lambda-eni-find-delete/).

Lambda shares ENIs across functions that use the same subnet and security group combination to avoid exhausting subnet IPs. After you delete or detach all functions and function versions referencing an ENI, Lambda releases and deletes it within 20 to 40 minutes. If the function's execution role was deleted before Lambda could clean up the ENI, you will have to delete the ENI manually.

All of the information in this post comes from the linked AWS documentation.
