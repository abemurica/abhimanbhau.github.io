---
categories:
- AWS
- Lambda
date: '2020-06-24T18:30:00Z'
seo:
  date_modified: 2020-06-24 20:18:49 -0500
tags:
- API Gateway
- AWS
- Fix
- troubleshooting
- networking
- API Gateway semicolon
- API GW semicolon fix
- gateway semicolon not working
- aws semicolon incorrect data
- akolte
- abhiman kolte
- howto
title: Resolving semicolon issues in AWS API Gateway URLs
toc: true
---

AWS API Gateway treats semicolons (`;`) in request URL query strings or path parameters as delimiters, which splits values before they reach backend integrations such as AWS Lambda.

![How semicolons split API Gateway query parameters vs %3B encoding](/images/diagrams/api-gateway-semicolon.png)

## The limitation

The [AWS API Gateway Known Issues](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-known-issues.html) documentation states:

> The semicolon character (;) is not supported for any request URL query string and results in the data being split.

For example, in this request:

```
https://API_INVOKE_URL/v1?q=abcd;20
```

API Gateway splits `abcd;20` at the semicolon and passes an incomplete value for `q`.

## Workaround

URL-encode the semicolon as `%3B` so API Gateway passes the full parameter value intact.

Original URL:

```
https://API_INVOKE_URL/v1?q=abcd;20
```

URL-encoded URL:

```
https://API_INVOKE_URL/v1?q=abcd%3B20
```

After URL decoding, the backend receives `q` as `abcd;20`.
