# Synthetic wearable data: 1,000 synthetic users

This folder holds synthetic wearable data: the year 2025 for 1,000 users.

The data is synthetic. No user in it is a real person.
The data types and their IDs follow the Thryve API. The folder holds no evaluation output:
no scores, risk profiles or derived health metrics.

## Terms of use

This dataset is provided for use within the hackathon only. Do not pass it on, publish it or
use it for other purposes, including the training of models outside the hackathon. Delete it after the hackathon.

The file `LICENSE.txt` holds the same terms.

## Files

```
users.csv            one row per user: demographics, behaviour cluster, data source, available data types, file names
daily/<user_id>.csv  one row per day and data type
epoch/<user_id>.csv  one row per time interval and data type
README.md            this file
LICENSE.txt          terms of use
```

All files are UTF-8 CSV with a header row. User IDs run from `U0001` to `U1000`.

## users.csv

| Column | Meaning |
|---|---|
| `user_id` | User ID, also the file name in `daily/` and `epoch/` |
| `gender` | `female` or `male` |
| `age_band` | Age in 10-year bands, for example `30-39` |
| `profile`, `profile_name` | The behaviour cluster the generator drew the user from. It describes activity and sleep habits. It is not a risk score and not an evaluation result |
| `data_source` | The connected wearable: Garmin, Fitbit, Apple or Withings |
| `data_source_id` | Data source ID: 1 Fitbit, 2 Garmin, 5 Apple, 8 Withings |
| `daily_data_types` | The daily data type IDs this user has, separated by spaces |
| `epoch_data_types` | The epoch data type IDs this user has, separated by spaces |
| `first_day`, `last_day` | First and last day with daily data |
| `days_with_data` | Number of days with at least one daily value |
| `daily_file`, `epoch_file` | Path of the user's two files, relative to this folder |

Every user has one data source.

### Composition

The composition is set by design. Every data source has the same number of users, and the shares of gender, age band and behaviour cluster are fixed numbers that are the same for every data source. The composition describes no real user base, so shares across users (for example the share of inactive users) carry no meaning. The data of one user is not affected by this.

| Data source | Users | Female | Male |
|---|---|---|---|
| Garmin | 250 | 125 | 125 |
| Fitbit | 250 | 125 | 125 |
| Apple | 250 | 125 | 125 |
| Withings | 250 | 125 | 125 |
| **All** | **1,000** | **500** | **500** |

| Age band | 20-29 | 30-39 | 40-49 | 50-59 | 60-69 |
|---|---|---|---|---|---|
| Female | 55 | 109 | 147 | 142 | 47 |
| Male | 45 | 143 | 153 | 106 | 53 |

### Behaviour clusters

| `profile` | `profile_name` | Users |
|---|---|---|
| 0 | Very active, steady activity | 300 |
| 1 | High resting HR, weekend couch | 252 |
| 2 | Fit, low resting HR, weekend active | 248 |
| 3 | Night owl, irregular sleep times | 200 |

### Time covered per user

Not every user covers the whole year. `first_day`, `last_day` and `days_with_data` in `users.csv` give each
user's span.

## Daily files

Columns: `day`, `data_type_id`, `data_type`, `value`. One row holds one value of one data type on one day. A day
without a measurement has no row.

| ID | Data type | Value | Unit | Users |
|---|---|---|---|---|
| 1000 | Steps | integer | steps per day | all |
| 2000 | SleepDuration | integer | minutes asleep | all |
| 2100 | SleepStartTime | timestamp | local time | all |
| 2101 | SleepEndTime | timestamp | local time | all |
| 3001 | HeartRateResting | integer | beats per minute | Garmin, 248 of 250 Fitbit, Apple, Withings |
| 3030 | VO2max | decimal | ml/kg/min, as the device estimates it | 122 of 250 Garmin, 178 of 250 Fitbit, 9 of 250 Apple |

The sleep values of a day describe the night that ends on that day. A night from 22:07 on 13 January to 06:22 on 14
January belongs to the day `2025-01-14`.

## Epoch files

Columns: `start`, `end`, `data_type_id`, `data_type`, `value`. One row holds one value over the interval from `start`
to `end`.

| ID | Data type | Value | Interval | Users |
|---|---|---|---|---|
| 1000 | Steps | decimal, steps in the interval | 15 minutes | Garmin, Apple, Withings |
| 1011 | ActiveBurnedCalories | decimal, kcal in the interval | 15 minutes | Garmin, Apple, Withings |
| 3000 | HeartRate | integer, mean beats per minute | 15 minutes | Garmin, Apple, Withings |
| 2000 | SleepStateBinary | `true` | variable | all |
| 2001 | SleepInBedBinary | `true` | variable | all |
| 2002 | SleepREMBinary | `true` | variable | all |
| 2003 | SleepDeepBinary | `true` | variable | all |
| 2005 | SleepLightBinary | `true` | variable | all |
| 2006 | SleepAwakeBinary | `true` | variable | all |

Fitbit users have sleep epochs only. Active calories appear only for users whose device records them; the Users
column gives the counts.

The sleep types are intervals, not a 15-minute grid. A row says the user was in that state from `start` to `end`.
Outside every row of a type the user was not in that state.
- The stage types 2002, 2003, 2005 and 2006 tile each night without overlap.
- SleepStateBinary (2000) covers the time asleep. An awake stage splits it, so one night holds several 2000 rows.
- SleepInBedBinary (2001) spans a whole sleep period, from its first stage to its last.

A quarter-hour without steps has no Steps row. A quarter-hour without a heart-rate measurement has no HeartRate
row.

## Times

All times are local wall-clock times in ISO 8601 (`2025-01-13T22:07:00`) without a time zone. Days are calendar days
in the user's local time.

## Working with the data

Python with pandas:

```python
import pandas as pd

users = pd.read_csv("users.csv")

# one user's daily data, one column per data type
daily = pd.read_csv("daily/U0001.csv")
wide = daily.pivot(index="day", columns="data_type", values="value")
wide["Steps"] = wide["Steps"].astype(float)

# all users' daily steps in one table
steps = pd.concat(
    pd.read_csv(f).assign(user_id=u)
    for u, f in zip(users["user_id"], users["daily_file"])
).query("data_type_id == 1000")

# minutes in deep sleep per night from the epoch file
epoch = pd.read_csv("epoch/U0001.csv", parse_dates=["start", "end"])
deep = epoch[epoch["data_type_id"] == 2003]
minutes = (deep["end"] - deep["start"]).dt.total_seconds() / 60
deep_per_night = minutes.groupby(deep["end"].dt.date).sum()
```

The `value` column mixes integers, decimals, timestamps and `true`. Load it as text and convert it per data type, as
the pivot example does.
