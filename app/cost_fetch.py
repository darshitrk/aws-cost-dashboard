import boto3
from datetime import datetime, timedelta, date, timezone


# -------- COST --------
def get_cost_data():
    ce = boto3.client('ce', region_name='us-east-1')

    today = date.today()
    start = (today - timedelta(days=30)).strftime('%Y-%m-%d')
    end   = today.strftime('%Y-%m-%d')

    res = ce.get_cost_and_usage(
        TimePeriod={'Start': start, 'End': end},
        Granularity='DAILY',
        Metrics=['UnblendedCost']
    )

    dates, costs, total = [], [], 0
    for r in res['ResultsByTime']:
        val = float(r['Total']['UnblendedCost']['Amount'])
        dates.append(r['TimePeriod']['Start'])
        costs.append(round(val, 3))
        total += val

    return {"total": round(total, 2), "dates": dates, "costs": costs}


# -------- METRICS --------
def get_all_metrics(instance_id):
    cw = boto3.client('cloudwatch', region_name='ap-south-1')

    def fetch(metric):
        res = cw.get_metric_statistics(
            Namespace='AWS/EC2',
            MetricName=metric,
            Dimensions=[{'Name': 'InstanceId', 'Value': instance_id}],
            StartTime=datetime.now(timezone.utc) - timedelta(hours=6),
            EndTime=datetime.now(timezone.utc),
            Period=300,
            Statistics=['Average']
        )
        data = sorted(res['Datapoints'], key=lambda x: x['Timestamp'])
        return [
            {"time": d['Timestamp'].strftime("%H:%M"), "value": round(d['Average'], 2)}
            for d in data
        ] if data else []

    return {
        "cpu":          fetch("CPUUtilization"),
        "network_in":   fetch("NetworkIn"),
        "network_out":  fetch("NetworkOut"),
        "packets_in":   fetch("NetworkPacketsIn"),
        "packets_out":  fetch("NetworkPacketsOut"),
        "cpu_credit":   fetch("CPUCreditUsage"),
        "cpu_balance":  fetch("CPUCreditBalance"),
        "disk_read":    fetch("DiskReadBytes"),
        "disk_write":   fetch("DiskWriteBytes"),
    }
