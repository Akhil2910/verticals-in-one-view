-- "On hold" is no longer a status: a project is either ongoing or completed.
update projects set status = 'Ongoing' where status = 'On hold';
