SELECT x.card AS omitted, avg(y.base_ms-y.aid_ms) AS mean_ms FROM (SELECT distinct card FROM trial) x JOIN trial y ON x.card<>y.card GROUP BY x.card
