/* Shared SAA-C03 catalog: exam domains, task statements and AWS services.
   Used by the browser (window.SAA_CATALOG) and by the serverless endpoint (require).
   Domain/task names follow the official AWS SAA-C03 exam guide.
   Bank ranges map the existing static question bank (assets/questions.js) onto domains/tasks. */
(function (root, factory) {
  var c = factory();
  if (typeof module === 'object' && module.exports) module.exports = c;
  else root.SAA_CATALOG = c;
})(typeof self !== 'undefined' ? self : this, function () {
  var D = 'https://docs.aws.amazon.com/';
  var DOMAINS = [
    { n: 'Design Secure Architectures', w: 30, c: 'var(--d1)', r: [1, 162] },
    { n: 'Design Resilient Architectures', w: 26, c: 'var(--d2)', r: [163, 300] },
    { n: 'Design High-Performing Architectures', w: 24, c: 'var(--d3)', r: [301, 424] },
    { n: 'Design Cost-Optimized Architectures', w: 20, c: 'var(--d4)', r: [425, 534] }
  ];
  // [id, name, bankFrom, bankTo]
  var TASKS = [
    ['1.1', 'Secure access to AWS resources', 1, 51],
    ['1.2', 'Secure workloads and applications', 52, 107],
    ['1.3', 'Data security controls', 108, 162],
    ['2.1', 'Scalable, loosely coupled architectures', 163, 229],
    ['2.2', 'Highly available, fault-tolerant architectures', 230, 300],
    ['3.1', 'High-performing storage', 301, 324],
    ['3.2', 'High-performing, elastic compute', 325, 348],
    ['3.3', 'High-performing databases', 349, 378],
    ['3.4', 'High-performing networks', 379, 401],
    ['3.5', 'Data ingestion and transformation', 402, 424],
    ['4.1', 'Cost-optimized storage', 425, 453],
    ['4.2', 'Cost-optimized compute', 454, 485],
    ['4.3', 'Cost-optimized databases', 486, 506],
    ['4.4', 'Cost-optimized networks', 507, 534]
  ];
  // [id, display name, alias regex source (case-insensitive), documentation landing page]
  var SERVICES = [
    ['iam', 'IAM', '\\bIAM\\b|identity and access management|instance profile|permissions? boundar|\\bSTS\\b', D + 'IAM/latest/UserGuide/introduction.html'],
    ['orgs', 'AWS Organizations', 'organizations|\\bSCPs?\\b|service control polic', D + 'organizations/latest/userguide/orgs_introduction.html'],
    ['cognito', 'Amazon Cognito', 'cognito', D + 'cognito/latest/developerguide/what-is-amazon-cognito.html'],
    ['kms', 'AWS KMS', '\\bKMS\\b|key management service|customer managed key', D + 'kms/latest/developerguide/overview.html'],
    ['secrets', 'Secrets Manager', 'secrets manager|parameter store', D + 'secretsmanager/latest/userguide/intro.html'],
    ['acm', 'AWS Certificate Manager', 'certificate manager|\\bACM\\b', D + 'acm/latest/userguide/acm-overview.html'],
    ['waf', 'AWS WAF', '\\bWAF\\b', D + 'waf/latest/developerguide/waf-chapter.html'],
    ['shield', 'AWS Shield', 'shield', D + 'waf/latest/developerguide/shield-chapter.html'],
    ['guardduty', 'Amazon GuardDuty', 'guardduty', D + 'guardduty/latest/ug/what-is-guardduty.html'],
    ['macie', 'Amazon Macie', 'macie', D + 'macie/latest/user/what-is-macie.html'],
    ['inspector', 'Amazon Inspector', 'inspector', D + 'inspector/latest/user/what-is-inspector.html'],
    ['cloudtrail', 'AWS CloudTrail', 'cloudtrail', D + 'awscloudtrail/latest/userguide/cloudtrail-user-guide.html'],
    ['config', 'AWS Config', 'aws config\\b', D + 'config/latest/developerguide/WhatIsConfig.html'],
    ['cloudwatch', 'Amazon CloudWatch', 'cloudwatch', D + 'AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html'],
    ['ssm', 'Systems Manager', 'systems manager|\\bSSM\\b', D + 'systems-manager/latest/userguide/what-is-systems-manager.html'],
    ['cfn', 'AWS CloudFormation', 'cloudformation', D + 'AWSCloudFormation/latest/UserGuide/Welcome.html'],
    ['s3', 'Amazon S3', '\\bS3\\b|glacier|simple storage service', D + 'AmazonS3/latest/userguide/Welcome.html'],
    ['ebs', 'Amazon EBS', '\\bEBS\\b|elastic block store', D + 'ebs/latest/userguide/what-is-ebs.html'],
    ['efs', 'Amazon EFS', '\\bEFS\\b|elastic file system', D + 'efs/latest/ug/whatisefs.html'],
    ['fsx', 'Amazon FSx', '\\bFSx\\b', D + 'fsx/'],
    ['sgw', 'Storage Gateway', 'storage gateway', D + 'storagegateway/latest/userguide/WhatIsStorageGateway.html'],
    ['datasync', 'AWS DataSync', 'datasync', D + 'datasync/latest/userguide/what-is-datasync.html'],
    ['snow', 'AWS Snow Family', 'snowball|snowcone|snowmobile|snow family', D + 'snowball/latest/developer-guide/whatissnowball.html'],
    ['backup', 'AWS Backup', 'aws backup', D + 'aws-backup/latest/devguide/whatisbackup.html'],
    ['transfer', 'AWS Transfer Family', 'transfer family|\\bSFTP\\b', D + 'transfer/latest/userguide/what-is-aws-transfer-family.html'],
    ['ec2', 'Amazon EC2', '\\bEC2\\b|elastic compute cloud|spot instance|reserved instance|savings plan|dedicated host|placement group', D + 'AWSEC2/latest/UserGuide/concepts.html'],
    ['asg', 'EC2 Auto Scaling', 'auto scaling', D + 'autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html'],
    ['elb', 'Elastic Load Balancing', 'load balancer|\\bALB\\b|\\bNLB\\b|\\bELB\\b|gateway load balancer', D + 'elasticloadbalancing/latest/userguide/what-is-load-balancing.html'],
    ['lambda', 'AWS Lambda', 'lambda', D + 'lambda/latest/dg/welcome.html'],
    ['ecs', 'Amazon ECS / Fargate', '\\bECS\\b|fargate|elastic container service', D + 'AmazonECS/latest/developerguide/Welcome.html'],
    ['eks', 'Amazon EKS', '\\bEKS\\b|kubernetes', D + 'eks/latest/userguide/what-is-eks.html'],
    ['beanstalk', 'Elastic Beanstalk', 'beanstalk', D + 'elasticbeanstalk/latest/dg/Welcome.html'],
    ['batch', 'AWS Batch', 'aws batch', D + 'batch/latest/userguide/what-is-batch.html'],
    ['rds', 'Amazon RDS', '\\bRDS\\b|relational database service|read replica|multi-az', D + 'AmazonRDS/latest/UserGuide/Welcome.html'],
    ['aurora', 'Amazon Aurora', 'aurora', D + 'AmazonRDS/latest/AuroraUserGuide/CHAP_AuroraOverview.html'],
    ['dynamodb', 'Amazon DynamoDB', 'dynamodb|\\bDAX\\b', D + 'amazondynamodb/latest/developerguide/Introduction.html'],
    ['elasticache', 'Amazon ElastiCache', 'elasticache|memcached|redis', D + 'AmazonElastiCache/latest/red-ug/WhatIs.html'],
    ['redshift', 'Amazon Redshift', 'redshift', D + 'redshift/latest/mgmt/welcome.html'],
    ['dms', 'AWS DMS', '\\bDMS\\b|database migration service|schema conversion', D + 'dms/latest/userguide/Welcome.html'],
    ['neptune', 'Amazon Neptune / DocumentDB', 'neptune|documentdb|keyspaces|timestream', D + 'neptune/latest/userguide/intro.html'],
    ['vpc', 'Amazon VPC', '\\bVPC\\b|security group|network ACL|NAT gateway|internet gateway|subnet|endpoint', D + 'vpc/latest/userguide/what-is-amazon-vpc.html'],
    ['privatelink', 'AWS PrivateLink', 'privatelink|interface endpoint|gateway endpoint', D + 'vpc/latest/privatelink/what-is-privatelink.html'],
    ['tgw', 'Transit Gateway', 'transit gateway|vpc peering', D + 'vpc/latest/tgw/what-is-transit-gateway.html'],
    ['dx', 'AWS Direct Connect', 'direct connect', D + 'directconnect/latest/UserGuide/Welcome.html'],
    ['vpn', 'Site-to-Site VPN', 'site-to-site|\\bVPN\\b', D + 'vpn/latest/s2svpn/VPC_VPN.html'],
    ['route53', 'Amazon Route 53', 'route ?53', D + 'Route53/latest/DeveloperGuide/Welcome.html'],
    ['cloudfront', 'Amazon CloudFront', 'cloudfront', D + 'AmazonCloudFront/latest/DeveloperGuide/Introduction.html'],
    ['ga', 'AWS Global Accelerator', 'global accelerator', D + 'global-accelerator/latest/dg/what-is-global-accelerator.html'],
    ['apigw', 'Amazon API Gateway', 'api gateway', D + 'apigateway/latest/developerguide/welcome.html'],
    ['sqs', 'Amazon SQS', '\\bSQS\\b|simple queue service', D + 'AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html'],
    ['sns', 'Amazon SNS', '\\bSNS\\b|simple notification service', D + 'sns/latest/dg/welcome.html'],
    ['eventbridge', 'Amazon EventBridge', 'eventbridge', D + 'eventbridge/latest/userguide/eb-what-is.html'],
    ['sfn', 'AWS Step Functions', 'step functions', D + 'step-functions/latest/dg/welcome.html'],
    ['kinesis', 'Amazon Kinesis', 'kinesis|firehose', D + 'streams/latest/dev/introduction.html'],
    ['msk', 'Amazon MSK', '\\bMSK\\b|managed streaming|kafka', D + 'msk/latest/developerguide/what-is-msk.html'],
    ['glue', 'AWS Glue', '\\bglue\\b', D + 'glue/latest/dg/what-is-glue.html'],
    ['athena', 'Amazon Athena', 'athena', D + 'athena/latest/ug/what-is.html'],
    ['opensearch', 'Amazon OpenSearch', 'opensearch|elasticsearch', D + 'opensearch-service/latest/developerguide/what-is.html'],
    ['emr', 'Amazon EMR', '\\bEMR\\b', D + 'emr/latest/ManagementGuide/emr-what-is-emr.html'],
    ['quicksight', 'Amazon QuickSight', 'quicksight', D + 'quicksight/latest/user/welcome.html'],
    ['lakeformation', 'AWS Lake Formation', 'lake formation', D + 'lake-formation/latest/dg/what-is-lake-formation.html'],
    ['ce', 'Cost management tools', 'cost explorer|aws budgets|trusted advisor|cost and usage|cost allocation', D + 'cost-management/latest/userguide/what-is-costmanagement.html'],
    ['wa', 'Well-Architected Framework', 'well-architected', D + 'wellarchitected/latest/framework/welcome.html']
  ];
  return { DOMAINS: DOMAINS, TASKS: TASKS, SERVICES: SERVICES };
});
